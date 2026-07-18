import { Prisma } from '@prisma/client';
import prisma from '../config/database';
import { AdminAction, AdminActionType } from '../types';

type PrismaAdminAction = Awaited<ReturnType<typeof prisma.adminAction.findUniqueOrThrow>>;

const toAdminAction = (r: PrismaAdminAction): AdminAction => ({
  id:        r.id,
  adminId:   r.adminId,
  action:    r.action as AdminActionType,
  targetId:  r.targetId,
  details:   r.details as Record<string, unknown> | null,
  createdAt: r.createdAt.toISOString(),
});

export default class AdminActionStore {
  // Fire-and-forget audit log — called after every mutating admin action.
  static async log(
    adminId: string,
    action: AdminActionType,
    targetId?: string,
    details?: Record<string, unknown>,
  ): Promise<void> {
    await prisma.adminAction.create({
      data: {
        adminId,
        action,
        targetId: targetId ?? null,
        details:  details ? (details as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  }

  static async list(limit = 50): Promise<AdminAction[]> {
    const rows = await prisma.adminAction.findMany({
      orderBy: { createdAt: 'desc' },
      take:    limit,
    });
    return rows.map(toAdminAction);
  }
}
