import prisma from '../config/database';

export interface ProfileViewRow {
  viewerId: string;
  createdAt: Date;
}

export default class ProfileViewStore {
  static async record(viewerId: string, viewedId: string): Promise<void> {
    await prisma.profileView.create({ data: { viewerId, viewedId } });
  }

  // Most recent view per distinct viewer, newest first
  static async listRecentViewersFor(viewedId: string, limit: number): Promise<ProfileViewRow[]> {
    const rows = await prisma.profileView.findMany({
      where:   { viewedId },
      orderBy: { createdAt: 'desc' },
      select:  { viewerId: true, createdAt: true },
      take:    limit * 5, // over-fetch since we dedupe by viewerId below
    });

    const seen = new Set<string>();
    const deduped: ProfileViewRow[] = [];
    for (const row of rows) {
      if (seen.has(row.viewerId)) continue;
      seen.add(row.viewerId);
      deduped.push(row);
      if (deduped.length >= limit) break;
    }
    return deduped;
  }

  static async countDistinctViewers(viewedId: string): Promise<number> {
    const rows = await prisma.profileView.findMany({
      where:   { viewedId },
      distinct: ['viewerId'],
      select:  { viewerId: true },
    });
    return rows.length;
  }
}
