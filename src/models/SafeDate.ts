import prisma from '../config/database';
import { Prisma } from '@prisma/client';
import { SafeDate, SafeDateStatus, SafeDateLocation } from '../types';

type PrismaSafeDate = Awaited<ReturnType<typeof prisma.safeDate.findUniqueOrThrow>>;

const asInput = <T>(v: T): Prisma.InputJsonValue => v as unknown as Prisma.InputJsonValue;
const fromJson = <T>(v: unknown): T => v as unknown as T;

const toSafeDate = (d: PrismaSafeDate): SafeDate => ({
  id:                d.id,
  userId:            d.userId,
  withUserId:        d.withUserId ?? null,
  matchId:           d.matchId ?? null,
  location:          fromJson<SafeDateLocation>(d.location),
  scheduledAt:       d.scheduledAt.toISOString(),
  checkinDueAt:      d.checkinDueAt.toISOString(),
  status:            d.status as SafeDateStatus,
  trustedContactIds: d.trustedContactIds,
  sosTriggeredAt:    d.sosTriggeredAt ? d.sosTriggeredAt.toISOString() : null,
  checkedInAt:       d.checkedInAt ? d.checkedInAt.toISOString() : null,
  createdAt:         d.createdAt.toISOString(),
  updatedAt:         d.updatedAt.toISOString(),
});

export default class SafeDateStore {
  static async create(data: {
    userId: string; withUserId?: string; matchId?: string;
    location: SafeDateLocation; scheduledAt: Date; checkinDueAt: Date; trustedContactIds: string[];
  }): Promise<SafeDate> {
    const row = await prisma.safeDate.create({
      data: {
        userId:            data.userId,
        withUserId:        data.withUserId,
        matchId:           data.matchId,
        location:          asInput(data.location),
        scheduledAt:       data.scheduledAt,
        checkinDueAt:      data.checkinDueAt,
        trustedContactIds: data.trustedContactIds,
        status:            'planned',
      },
    });
    return toSafeDate(row);
  }

  static async findById(id: string): Promise<SafeDate | null> {
    const row = await prisma.safeDate.findUnique({ where: { id } });
    return row ? toSafeDate(row) : null;
  }

  static async listForUser(userId: string): Promise<SafeDate[]> {
    const rows = await prisma.safeDate.findMany({
      where:   { userId },
      orderBy: { scheduledAt: 'desc' },
    });
    return rows.map(toSafeDate);
  }

  static async setStatus(id: string, status: SafeDateStatus, extra: {
    checkedInAt?: Date; sosTriggeredAt?: Date;
  } = {}): Promise<SafeDate> {
    const row = await prisma.safeDate.update({
      where: { id },
      data:  { status, ...extra },
    });
    return toSafeDate(row);
  }

  // Dates that were never checked in and have blown past their check-in deadline
  static async findOverdue(): Promise<SafeDate[]> {
    const rows = await prisma.safeDate.findMany({
      where: { status: 'planned', checkinDueAt: { lt: new Date() } },
    });
    return rows.map(toSafeDate);
  }
}
