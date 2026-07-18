import prisma from '../config/database';
import UserStore from '../models/User';
import ReportStore from '../models/Report';
import AdminActionStore from '../models/AdminAction';
import EventStore from '../models/Event';
import * as billingService from './billingService';
import { DEFAULT_PREMIUM_DURATION_DAYS, REPORT_STATUSES } from '../config/constants';
import { AppError, Event, Report, SafeUser } from '../types';

// ── Dashboard ────────────────────────────────────────────────────────────

export const getDashboard = async (): Promise<{
  users: number; reports: number; matches: number; service: string;
}> => {
  const [users, reports, matches] = await Promise.all([
    prisma.user.count(),
    prisma.report.count(),
    prisma.match.count(),
  ]);
  return { users, reports, matches, service: 'bumpinto-admin' };
};

// ── Users ────────────────────────────────────────────────────────────────

export interface AdminUserRow {
  id: string; firstName: string; email: string | null; phone: string;
  isActive: boolean; createdAt: Date; subscriptionTier: string;
}

// `search` matches firstName/email/phone (case-insensitive substring).
export const listUsers = async (params: {
  search?: string; limit?: number; offset?: number;
}): Promise<{ users: AdminUserRow[]; count: number }> => {
  const limit  = Math.min(params.limit ?? 50, 200);
  const offset = params.offset ?? 0;

  const where = params.search
    ? {
        OR: [
          { firstName: { contains: params.search, mode: 'insensitive' as const } },
          { email:     { contains: params.search, mode: 'insensitive' as const } },
          { phone:     { contains: params.search } },
        ],
      }
    : undefined;

  const [users, count] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take:    limit,
      skip:    offset,
      select: {
        id: true, firstName: true, email: true, phone: true,
        isActive: true, createdAt: true, subscriptionTier: true,
      },
    }),
    prisma.user.count({ where }),
  ]);

  return { users, count };
};

export const getUser = async (userId: string): Promise<SafeUser> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  return UserStore.sanitize(user);
};

export const deactivateUser = async (adminId: string, userId: string): Promise<SafeUser> => {
  const user = await UserStore.update(userId, { isActive: false });
  if (!user) throw new AppError('User not found', 404);
  await AdminActionStore.log(adminId, 'user.deactivate', userId);
  return UserStore.sanitize(user);
};

export const reactivateUser = async (adminId: string, userId: string): Promise<SafeUser> => {
  const user = await UserStore.update(userId, { isActive: true });
  if (!user) throw new AppError('User not found', 404);
  await AdminActionStore.log(adminId, 'user.reactivate', userId);
  return UserStore.sanitize(user);
};

export const deleteUser = async (adminId: string, userId: string): Promise<void> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  // Log before deleting — the target row (and any FK-adjacent audit value) won't exist after.
  await AdminActionStore.log(adminId, 'user.delete', userId, { email: user.email, phone: user.phone });
  await UserStore.deleteWithAllData(userId);
};

export const verifyUserPhoto = async (adminId: string, userId: string): Promise<SafeUser> => {
  const existing = await UserStore.findById(userId);
  if (!existing) throw new AppError('User not found', 404);

  const user = await UserStore.update(userId, {
    verification: { ...existing.verification, photoVerified: true },
  });
  if (!user) throw new AppError('User not found', 404);
  await AdminActionStore.log(adminId, 'user.verify_photo', userId);
  return UserStore.sanitize(user);
};

export const grantPremium = async (
  adminId: string,
  userId: string,
  days: number = DEFAULT_PREMIUM_DURATION_DAYS,
): Promise<SafeUser> => {
  await billingService.subscribe(userId, 'premium', days);
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  await AdminActionStore.log(adminId, 'user.grant_premium', userId, { days });
  return UserStore.sanitize(user);
};

export const revokePremium = async (adminId: string, userId: string): Promise<SafeUser> => {
  await billingService.cancel(userId);
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  await AdminActionStore.log(adminId, 'user.revoke_premium', userId);
  return UserStore.sanitize(user);
};

// ── Reports ──────────────────────────────────────────────────────────────

export const listReports = async (status?: string): Promise<Report[]> => {
  if (status && !(REPORT_STATUSES as readonly string[]).includes(status))
    throw new AppError(`status must be one of: ${REPORT_STATUSES.join(', ')}`, 400);
  return ReportStore.listAll(status as Report['status'] | undefined);
};

export const setReportStatus = async (
  adminId: string,
  reportId: string,
  status: string,
): Promise<Report> => {
  if (!(REPORT_STATUSES as readonly string[]).includes(status))
    throw new AppError(`status must be one of: ${REPORT_STATUSES.join(', ')}`, 400);

  const existing = await ReportStore.findById(reportId);
  if (!existing) throw new AppError('Report not found', 404);

  const report = await ReportStore.setStatus(reportId, status as Report['status']);
  if (!report) throw new AppError('Report not found', 404);
  await AdminActionStore.log(adminId, 'report.status', reportId, {
    from: existing.status, to: status,
  });
  return report;
};

// ── Events ───────────────────────────────────────────────────────────────

export const listPendingEvents = async (params: {
  limit?: number; offset?: number;
} = {}): Promise<{ events: (Event & { host: SafeUser })[]; count: number }> => {
  const { events, count } = await EventStore.listByStatus('pending', params);
  const withHost = await Promise.all(events.map(async (event) => {
    const host = await UserStore.findById(event.hostId);
    return { ...event, host: host ? UserStore.sanitize(host) : null };
  }));
  return { events: withHost.filter((e): e is Event & { host: SafeUser } => e.host !== null), count };
};

const findPendingOwned = async (eventId: string): Promise<Event> => {
  const event = await EventStore.findById(eventId);
  if (!event) throw new AppError('Event not found', 404);
  if (event.status !== 'pending') throw new AppError(`Event is already ${event.status}, not pending`, 400);
  return event;
};

export const approveEvent = async (adminId: string, eventId: string): Promise<Event> => {
  await findPendingOwned(eventId);
  const event = await EventStore.setStatus(eventId, 'upcoming');
  await AdminActionStore.log(adminId, 'event.approve', eventId);
  return event;
};

export const rejectEvent = async (adminId: string, eventId: string, reason?: string): Promise<Event> => {
  await findPendingOwned(eventId);
  const event = await EventStore.setStatus(eventId, 'rejected');
  await AdminActionStore.log(adminId, 'event.reject', eventId, reason ? { reason } : undefined);
  return event;
};

// ── Audit log ────────────────────────────────────────────────────────────

export const listActions = (limit?: number) => AdminActionStore.list(limit);
