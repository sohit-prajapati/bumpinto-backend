import SafeDateStore from '../models/SafeDate';
import TrustedContactStore from '../models/TrustedContact';
import UserStore from '../models/User';
import * as emailService from './emailService';
import logger from '../config/logger';
import { SAFE_DATE_OVERDUE_SWEEP_MS } from '../config/constants';
import { AppError, SafeDate, SafeDateLocation } from '../types';

const alertTrustedContacts = async (
  date: SafeDate,
  reason: 'sos' | 'checkin_overdue',
): Promise<void> => {
  const [user, contacts] = await Promise.all([
    UserStore.findById(date.userId),
    TrustedContactStore.findManyByIds(date.trustedContactIds),
  ]);
  if (!user) return;

  await Promise.all(
    contacts
      .filter((c) => c.email)
      .map((c) => emailService.sendSafetyAlert(c.email as string, c.name, user.firstName, {
        reason,
        locationLabel: date.location.label,
        scheduledAt:   date.scheduledAt,
      })),
  );
};

export const createDate = async (userId: string, params: {
  location: SafeDateLocation; scheduledAt: string; checkinDueAt: string;
  trustedContactIds: string[]; withUserId?: string; matchId?: string;
}): Promise<SafeDate> => {
  const { location, trustedContactIds, withUserId, matchId } = params;

  if (!location?.label?.trim()) throw new AppError('"location.label" is required', 400);
  if (!Array.isArray(trustedContactIds) || trustedContactIds.length === 0)
    throw new AppError('At least one trusted contact is required', 400);

  const scheduledAt  = new Date(params.scheduledAt);
  const checkinDueAt = new Date(params.checkinDueAt);
  if (isNaN(scheduledAt.getTime()) || isNaN(checkinDueAt.getTime()))
    throw new AppError('"scheduledAt" and "checkinDueAt" must be valid dates', 400);
  if (checkinDueAt <= scheduledAt)
    throw new AppError('"checkinDueAt" must be after "scheduledAt"', 400);
  if (checkinDueAt <= new Date())
    throw new AppError('"checkinDueAt" must be in the future', 400);

  const contacts = await TrustedContactStore.findManyByIds(trustedContactIds);
  const owned = contacts.filter((c) => c.userId === userId);
  if (owned.length !== trustedContactIds.length)
    throw new AppError('One or more trusted contacts were not found', 400);

  return SafeDateStore.create({
    userId, withUserId, matchId, location, scheduledAt, checkinDueAt,
    trustedContactIds,
  });
};

export const listForUser = (userId: string): Promise<SafeDate[]> => SafeDateStore.listForUser(userId);

const findOwned = async (dateId: string, userId: string): Promise<SafeDate> => {
  const date = await SafeDateStore.findById(dateId);
  if (!date || date.userId !== userId) throw new AppError('Safe-date not found', 404);
  return date;
};

export const checkin = async (dateId: string, userId: string): Promise<SafeDate> => {
  const date = await findOwned(dateId, userId);
  if (date.status !== 'planned' && date.status !== 'overdue')
    throw new AppError(`Cannot check in — date is already ${date.status}`, 400);

  return SafeDateStore.setStatus(dateId, 'checked_in', { checkedInAt: new Date() });
};

export const sos = async (dateId: string, userId: string): Promise<SafeDate> => {
  const date = await findOwned(dateId, userId);
  if (date.status === 'sos') return date;

  const updated = await SafeDateStore.setStatus(dateId, 'sos', { sosTriggeredAt: new Date() });
  await alertTrustedContacts(updated, 'sos');
  return updated;
};

// Marks dates past their check-in deadline as overdue and alerts trusted contacts.
// Exported for tests; also driven by the background watcher below.
export const sweepOverdue = async (): Promise<void> => {
  const overdue = await SafeDateStore.findOverdue();
  for (const date of overdue) {
    const updated = await SafeDateStore.setStatus(date.id, 'overdue');
    try {
      await alertTrustedContacts(updated, 'checkin_overdue');
    } catch (err) {
      logger.warn(`safe-date overdue alert failed for ${date.id}: ${(err as Error).message}`);
    }
  }
};

let watcherStarted = false;

// Idempotent — safe to call once from server bootstrap
export const startOverdueWatcher = (): void => {
  if (watcherStarted) return;
  watcherStarted = true;
  setInterval(() => {
    sweepOverdue().catch((err: Error) => logger.warn(`safe-date sweep failed: ${err.message}`));
  }, SAFE_DATE_OVERDUE_SWEEP_MS);
};
