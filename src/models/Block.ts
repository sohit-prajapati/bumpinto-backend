import prisma from '../config/database';
import { Block } from '../types';

type PrismaBlock = Awaited<ReturnType<typeof prisma.block.findUniqueOrThrow>>;

const toBlock = (b: PrismaBlock): Block => ({
  id:        b.id,
  blockerId: b.blockerId,
  blockedId: b.blockedId,
  createdAt: b.createdAt.toISOString(),
});

export default class BlockStore {
  static async block(blockerId: string, blockedId: string): Promise<Block> {
    const row = await prisma.block.upsert({
      where:  { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId },
      update: {},
    });
    return toBlock(row);
  }

  static async unblock(blockerId: string, blockedId: string): Promise<void> {
    await prisma.block.deleteMany({ where: { blockerId, blockedId } });
  }

  // True if either user has blocked the other (in any direction)
  static async isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    const count = await prisma.block.count({
      where: {
        OR: [
          { blockerId: a, blockedId: b },
          { blockerId: b, blockedId: a },
        ],
      },
    });
    return count > 0;
  }

  // Users this person has blocked (for the user's "blocked list" UI)
  static async listBlockedIds(blockerId: string): Promise<string[]> {
    const rows = await prisma.block.findMany({
      where:  { blockerId },
      select: { blockedId: true },
    });
    return rows.map((r) => r.blockedId);
  }

  // Every id connected to this user by a block in either direction — used to
  // scrub discovery, likes, and matches so blocked pairs never see each other.
  static async relatedIds(userId: string): Promise<string[]> {
    const rows = await prisma.block.findMany({
      where:  { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    });
    const ids = new Set<string>();
    for (const r of rows) {
      ids.add(r.blockerId === userId ? r.blockedId : r.blockerId);
    }
    return [...ids];
  }
}
