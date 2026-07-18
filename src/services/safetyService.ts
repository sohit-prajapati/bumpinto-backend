import BlockStore from '../models/Block';
import ReportStore from '../models/Report';
import MatchStore from '../models/Match';
import ChatStore from '../models/Chat';
import UserStore from '../models/User';
import { REPORT_REASONS } from '../config/constants';
import { AppError, ReportReason, SafeUser, Report } from '../types';

// ── Blocking ──────────────────────────────────────────────────────────────

export const block = async (blockerId: string, blockedId: string): Promise<void> => {
  if (blockerId === blockedId) throw new AppError('You cannot block yourself', 400);

  const target = await UserStore.findById(blockedId);
  if (!target) throw new AppError('User not found', 404);

  await BlockStore.block(blockerId, blockedId);

  // Tear down any relationship: deactivate the match and hide the conversation
  const match = await MatchStore.findBetween(blockerId, blockedId);
  if (match) {
    await MatchStore.deactivate(match.id, blockerId);
    if (match.conversationId) await ChatStore.softDelete(match.conversationId, blockerId);
  }
};

export const unblock = async (blockerId: string, blockedId: string): Promise<void> => {
  await BlockStore.unblock(blockerId, blockedId);

  // Undo what blocking tore down: if the pair had a match that got deactivated,
  // restore it and unhide the conversation so they can message again.
  const match = await MatchStore.findBetween(blockerId, blockedId);
  if (match && !match.active) {
    await MatchStore.reactivate(match.id);
    if (match.conversationId) await ChatStore.restore(match.conversationId, blockerId);
  }
};

export const listBlocked = async (userId: string): Promise<SafeUser[]> => {
  const ids   = await BlockStore.listBlockedIds(userId);
  const users = await UserStore.findManyByIds(ids);
  return users.map(UserStore.sanitize);
};

// ── Reporting ─────────────────────────────────────────────────────────────

export const report = async (params: {
  reporterId: string;
  reportedId: string;
  reason: ReportReason;
  details?: string;
  messageId?: string;
}): Promise<Report> => {
  const { reporterId, reportedId, reason } = params;

  if (reporterId === reportedId) throw new AppError('You cannot report yourself', 400);
  if (!(REPORT_REASONS as readonly string[]).includes(reason))
    throw new AppError(`reason must be one of: ${REPORT_REASONS.join(', ')}`, 400);

  const target = await UserStore.findById(reportedId);
  if (!target) throw new AppError('User not found', 404);

  return ReportStore.create(params);
};

export const listMyReports = (userId: string): Promise<Report[]> =>
  ReportStore.listByReporter(userId);
