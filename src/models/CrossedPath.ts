import prisma from '../config/database';

export interface CrossedPathRow {
  crossedId: string;
  distance:  number;
  crossedAt: Date;
}

export default class CrossedPathStore {
  // Most recent crossing per distinct counterpart, newest first
  static async listRecentForUser(userId: string, limit: number): Promise<CrossedPathRow[]> {
    const rows = await prisma.crossedPath.findMany({
      where:   { userId },
      orderBy: { crossedAt: 'desc' },
      select:  { crossedId: true, distance: true, crossedAt: true },
      take:    limit * 5, // over-fetch since we dedupe by crossedId below
    });

    const seen = new Set<string>();
    const deduped: CrossedPathRow[] = [];
    for (const row of rows) {
      if (seen.has(row.crossedId)) continue;
      seen.add(row.crossedId);
      deduped.push(row);
      if (deduped.length >= limit) break;
    }
    return deduped;
  }
}
