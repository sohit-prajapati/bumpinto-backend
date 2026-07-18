import prisma from '../config/database';
import { Swipe, Match, SwipeAction } from '../types';

type PrismaSwipe = Awaited<ReturnType<typeof prisma.swipe.findUniqueOrThrow>>;
type PrismaMatch = Awaited<ReturnType<typeof prisma.match.findUniqueOrThrow>>;

const LIKE_ACTIONS: SwipeAction[] = ['like', 'superlike'];

const toSwipe = (s: PrismaSwipe): Swipe => ({
  id:        s.id,
  swiperId:  s.swiperId,
  targetId:  s.targetId,
  action:    s.action as SwipeAction,
  createdAt: s.createdAt.toISOString(),
});

const toMatch = (m: PrismaMatch): Match => ({
  id:             m.id,
  userAId:        m.userAId,
  userBId:        m.userBId,
  conversationId: m.conversationId,
  active:         m.active,
  createdAt:      m.createdAt.toISOString(),
});

// Canonical pair ordering so a given pair always maps to one row
const order = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

export default class MatchStore {
  // ── Swipes ───────────────────────────────────────────────────────────────

  static async recordSwipe(swiperId: string, targetId: string, action: SwipeAction): Promise<Swipe> {
    const row = await prisma.swipe.upsert({
      where:  { swiperId_targetId: { swiperId, targetId } },
      create: { swiperId, targetId, action },
      update: { action },
    });
    return toSwipe(row);
  }

  // Has `swiperId` already liked `targetId`?
  static async hasLiked(swiperId: string, targetId: string): Promise<boolean> {
    const row = await prisma.swipe.findUnique({
      where: { swiperId_targetId: { swiperId, targetId } },
    });
    return !!row && LIKE_ACTIONS.includes(row.action as SwipeAction);
  }

  static async getSwipedTargetIds(swiperId: string): Promise<string[]> {
    const rows = await prisma.swipe.findMany({
      where:  { swiperId },
      select: { targetId: true },
    });
    return rows.map((r) => r.targetId);
  }

  // Most recent swipe by a user (for rewind)
  static async latestSwipe(swiperId: string): Promise<Swipe | null> {
    const row = await prisma.swipe.findFirst({
      where:   { swiperId },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toSwipe(row) : null;
  }

  static async deleteSwipe(swiperId: string, targetId: string): Promise<void> {
    await prisma.swipe.deleteMany({ where: { swiperId, targetId } });
  }

  // Users who liked (or superliked) me but whom I haven't swiped on yet
  static async likesReceived(userId: string): Promise<{ swiperId: string; action: SwipeAction }[]> {
    const swipedByMe = await MatchStore.getSwipedTargetIds(userId);
    const rows = await prisma.swipe.findMany({
      where: {
        targetId: userId,
        action:   { in: LIKE_ACTIONS },
        swiperId: { notIn: swipedByMe },
      },
      orderBy: { createdAt: 'desc' },
      select:  { swiperId: true, action: true },
    });
    return rows.map((r) => ({ swiperId: r.swiperId, action: r.action as SwipeAction }));
  }

  // ── Matches ──────────────────────────────────────────────────────────────

  static async createMatch(a: string, b: string, conversationId: string): Promise<Match> {
    const [userAId, userBId] = order(a, b);
    const row = await prisma.match.upsert({
      where:  { userAId_userBId: { userAId, userBId } },
      create: { userAId, userBId, conversationId, active: true },
      update: { active: true, conversationId },
    });
    return toMatch(row);
  }

  static async findBetween(a: string, b: string): Promise<Match | null> {
    const [userAId, userBId] = order(a, b);
    const row = await prisma.match.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });
    return row ? toMatch(row) : null;
  }

  static async areMatched(a: string, b: string): Promise<boolean> {
    const match = await MatchStore.findBetween(a, b);
    return !!match && match.active;
  }

  static async listForUser(userId: string): Promise<Match[]> {
    const rows = await prisma.match.findMany({
      where: {
        active: true,
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toMatch);
  }

  static async findById(id: string): Promise<Match | null> {
    const row = await prisma.match.findUnique({ where: { id } });
    return row ? toMatch(row) : null;
  }

  // Returns the deactivated match (or null if not found / not a member)
  static async deactivate(matchId: string, userId: string): Promise<Match | null> {
    const match = await MatchStore.findById(matchId);
    if (!match || !MatchStore.isMember(match, userId)) return null;
    const row = await prisma.match.update({
      where: { id: matchId },
      data:  { active: false },
    });
    return toMatch(row);
  }

  // Undoes a block-triggered deactivation so the pair can message again
  static async reactivate(matchId: string): Promise<Match> {
    const row = await prisma.match.update({
      where: { id: matchId },
      data:  { active: true },
    });
    return toMatch(row);
  }

  static isMember(match: Match, userId: string): boolean {
    return match.userAId === userId || match.userBId === userId;
  }

  static otherUserId(match: Match, userId: string): string {
    return match.userAId === userId ? match.userBId : match.userAId;
  }
}
