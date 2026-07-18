import prisma from '../config/database';
import { PhotoReveal } from '../types';

type PrismaPhotoReveal = Awaited<ReturnType<typeof prisma.photoReveal.findUniqueOrThrow>>;

const toPhotoReveal = (r: PrismaPhotoReveal): PhotoReveal => ({
  id:         r.id,
  matchId:    r.matchId,
  userId:     r.userId,
  revealedAt: r.revealedAt.toISOString(),
});

export default class PhotoRevealStore {
  static async reveal(matchId: string, userId: string): Promise<PhotoReveal> {
    const row = await prisma.photoReveal.upsert({
      where:  { matchId_userId: { matchId, userId } },
      create: { matchId, userId },
      update: {},
    });
    return toPhotoReveal(row);
  }

  static async hasRevealed(matchId: string, userId: string): Promise<boolean> {
    const row = await prisma.photoReveal.findUnique({
      where: { matchId_userId: { matchId, userId } },
    });
    return !!row;
  }

  static async findForMatch(matchId: string): Promise<PhotoReveal[]> {
    const rows = await prisma.photoReveal.findMany({ where: { matchId } });
    return rows.map(toPhotoReveal);
  }
}
