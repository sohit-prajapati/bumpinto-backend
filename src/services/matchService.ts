import MatchStore from '../models/Match';
import ChatStore from '../models/Chat';
import UserStore from '../models/User';
import BlockStore from '../models/Block';
import * as notificationService from './notificationService';
import { getPersonaText } from './personaService';
import { alwaysHidden, gateProfile } from './photoGateService';
import { computeCompatibility } from './compatibilityService';
import { haversineMeters } from '../utils/distance';
import logger from '../config/logger';
import { DAILY_PICKS_COUNT, DAILY_PICKS_POOL_SIZE } from '../config/constants';
import {
  AppError, SwipeAction, SwipeResult,
  DiscoveryProfile, LikeEntry, DailyPick, MatchWithUser, User,
} from '../types';

const VALID_ACTIONS: SwipeAction[] = ['like', 'pass', 'superlike'];

// Distance in metres between two users, or null if either lacks coordinates
const distanceBetween = (me: User, other: User): number | null => {
  const a = me.location?.coordinates;
  const b = other.location?.coordinates;
  if (!a || !b) return null;
  return Math.round(haversineMeters(a.lat, a.lng, b.lat, b.lng));
};

// ── Discovery ───────────────────────────────────────────────────────────────

export const getDiscovery = async (
  userId: string,
  limit: number,
  offset: number,
): Promise<DiscoveryProfile[]> => {
  const me = await UserStore.findById(userId);
  if (!me) throw new AppError('User not found', 404);

  // Never surface myself, anyone I've already swiped on, or any blocked pair
  const swiped     = await MatchStore.getSwipedTargetIds(userId);
  const blocked    = await BlockStore.relatedIds(userId);
  const excludeIds = [userId, ...swiped, ...blocked];

  const candidates = await UserStore.findCandidates({
    myGender:       me.gender,
    myInterestedIn: me.interestedIn,
    excludeIds,
    limit,
    offset,
  });

  return candidates
    .map((u) => alwaysHidden({
      ...UserStore.sanitize(u),
      distance:   distanceBetween(me, u),
      aiPersona:  getPersonaText(u),
    }))
    // Closest first when distance is known; unknown distances sink to the bottom
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
};

// Small, deterministically-ranked subset of the discovery pool, scored by
// compatibility rather than recency. Computed live — no caching model — so it
// naturally reflects the latest swipes/blocks each time it's requested.
export const getDailyPicks = async (userId: string): Promise<DailyPick[]> => {
  const me = await UserStore.findById(userId);
  if (!me) throw new AppError('User not found', 404);

  const swiped     = await MatchStore.getSwipedTargetIds(userId);
  const blocked    = await BlockStore.relatedIds(userId);
  const excludeIds = [userId, ...swiped, ...blocked];

  const candidates = await UserStore.findCandidates({
    myGender:       me.gender,
    myInterestedIn: me.interestedIn,
    excludeIds,
    limit:  DAILY_PICKS_POOL_SIZE,
    offset: 0,
  });

  return candidates
    .map((u) => alwaysHidden({
      ...UserStore.sanitize(u),
      distance:            distanceBetween(me, u),
      compatibilityScore:  computeCompatibility(me, u).score,
      aiPersona:           getPersonaText(u),
    }))
    .sort((a, b) => b.compatibilityScore - a.compatibilityScore || a.id.localeCompare(b.id))
    .slice(0, DAILY_PICKS_COUNT);
};

// ── Swiping ───────────────────────────────────────────────────────────────

export const swipe = async (
  swiperId: string,
  targetId: string,
  action: SwipeAction,
): Promise<SwipeResult> => {
  if (!VALID_ACTIONS.includes(action)) throw new AppError('Invalid swipe action', 400);
  if (swiperId === targetId)           throw new AppError('You cannot swipe on yourself', 400);

  const target = await UserStore.findById(targetId);
  if (!target) throw new AppError('Target user not found', 404);

  if (await BlockStore.isBlockedEitherWay(swiperId, targetId))
    throw new AppError('Cannot swipe on this user', 403);

  await MatchStore.recordSwipe(swiperId, targetId, action);

  // A pass can never create a match
  if (action === 'pass') return { matched: false, conversationId: null, user: null };

  // It's a match only if the target previously liked me
  const reciprocated = await MatchStore.hasLiked(targetId, swiperId);
  if (!reciprocated) {
    // Fire-and-forget — notifyMatch below covers the mutual-like case instead,
    // so this only ever fires for a one-sided like/superlike.
    notificationService.notifyLike(targetId, action)
      .catch((err: Error) => logger.warn(`like push notification failed: ${err.message}`));
    return { matched: false, conversationId: null, user: null };
  }

  // Mutual like → open a conversation and record the match
  const conversation = await ChatStore.findOrCreate(swiperId, targetId);
  await MatchStore.createMatch(swiperId, targetId, conversation.id);

  notificationService.notifyMatch(swiperId, targetId)
    .catch((err: Error) => logger.warn(`match push notification failed: ${err.message}`));

  return {
    matched:        true,
    conversationId: conversation.id,
    user:           alwaysHidden(UserStore.sanitize(target)),
  };
};

// Undo the most recent swipe; if it had produced a match, deactivate that too
export const rewind = async (userId: string): Promise<{ restoredUserId: string }> => {
  const last = await MatchStore.latestSwipe(userId);
  if (!last) throw new AppError('No swipe to undo', 404);

  const match = await MatchStore.findBetween(userId, last.targetId);
  if (match && match.active) {
    await MatchStore.deactivate(match.id, userId);
  }

  await MatchStore.deleteSwipe(userId, last.targetId);
  return { restoredUserId: last.targetId };
};

// ── Matches ─────────────────────────────────────────────────────────────────

export const listMatches = async (userId: string): Promise<MatchWithUser[]> => {
  const matches  = await MatchStore.listForUser(userId);
  const otherIds = matches.map((m) => MatchStore.otherUserId(m, userId));
  const users    = await UserStore.findManyByIds(otherIds);
  const byId     = new Map(users.map((u) => [u.id, u]));

  const rows = await Promise.all(matches.map(async (match) => {
    const other = byId.get(MatchStore.otherUserId(match, userId));
    if (!other) return null;
    return { match, user: await gateProfile(UserStore.sanitize(other), userId) };
  }));

  return rows.filter((x): x is MatchWithUser => x !== null);
};

export const unmatch = async (matchId: string, userId: string): Promise<void> => {
  const match = await MatchStore.deactivate(matchId, userId);
  if (!match) throw new AppError('Match not found', 404);
  // Conversation is automatically locked: chat sends are gated on an active match.
  // Soft-delete it from this user's chat list as well.
  if (match.conversationId) {
    await ChatStore.softDelete(match.conversationId, userId);
  }
};

// ── Likes received ────────────────────────────────────────────────────────────

export const likesReceived = async (userId: string): Promise<LikeEntry[]> => {
  const me = await UserStore.findById(userId);
  if (!me) throw new AppError('User not found', 404);

  const likes   = await MatchStore.likesReceived(userId);
  const blocked = new Set(await BlockStore.relatedIds(userId));
  const eligible = likes.filter((l) => !blocked.has(l.swiperId));
  const users    = await UserStore.findManyByIds(eligible.map((l) => l.swiperId));
  const actionById = new Map(eligible.map((l) => [l.swiperId, l.action]));

  return users.map((u) => alwaysHidden({
    ...UserStore.sanitize(u),
    distance:   distanceBetween(me, u),
    likeAction: (actionById.get(u.id) === 'superlike' ? 'superlike' : 'like') as 'like' | 'superlike',
    // Photos in this list are blurred/hidden for the viewer, so the AI persona
    // is what tells them who this person is — labeled as AI-generated in the UI
    aiPersona:  getPersonaText(u),
  }));
};
