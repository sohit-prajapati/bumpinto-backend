import ProfileViewStore from '../models/ProfileView';
import UserStore from '../models/User';
import BlockStore from '../models/Block';
import { isPremium } from './billingService';
import { gateProfile } from './photoGateService';
import { getPersonaText } from './personaService';
import { AppError, SafeUser, ViewerEntry, ViewersResult, WithPhotoGate } from '../types';

const VIEWERS_LIST_LIMIT = 50;

export const viewProfile = async (
  viewerId: string,
  viewedId: string,
): Promise<WithPhotoGate<SafeUser> & { aiPersona: string | null }> => {
  const target = await UserStore.findById(viewedId);
  if (!target) throw new AppError('User not found', 404);

  if (viewerId !== viewedId) {
    if (await BlockStore.isBlockedEitherWay(viewerId, viewedId))
      throw new AppError('Cannot view this profile', 403);
    await ProfileViewStore.record(viewerId, viewedId);
  }

  const gated = await gateProfile(UserStore.sanitize(target), viewerId);
  return { ...gated, aiPersona: getPersonaText(target) };
};

export const listViewers = async (userId: string): Promise<ViewersResult> => {
  const me = await UserStore.findById(userId);
  if (!me) throw new AppError('User not found', 404);

  const blocked = new Set(await BlockStore.relatedIds(userId));
  const rows = (await ProfileViewStore.listRecentViewersFor(userId, VIEWERS_LIST_LIMIT))
    .filter((r) => !blocked.has(r.viewerId));

  if (!isPremium(me)) {
    return { premiumRequired: true, count: rows.length };
  }

  const users = await UserStore.findManyByIds(rows.map((r) => r.viewerId));
  const byId  = new Map(users.map((u) => [u.id, u]));

  // A viewer can be someone I've matched with, so use the real per-viewer
  // gate (like the matches list) rather than alwaysHidden
  const viewers = (await Promise.all(
    rows.map(async (r) => {
      const user = byId.get(r.viewerId);
      if (!user) return null;
      return {
        user:     await gateProfile(UserStore.sanitize(user), userId),
        viewedAt: r.createdAt.toISOString(),
      };
    }),
  )).filter((v): v is ViewerEntry => v !== null);

  return { premiumRequired: false, count: viewers.length, viewers };
};
