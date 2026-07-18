import prisma from '../config/database';
import { Report, ReportReason } from '../types';

type PrismaReport = Awaited<ReturnType<typeof prisma.report.findUniqueOrThrow>>;

const toReport = (r: PrismaReport): Report => ({
  id:         r.id,
  reporterId: r.reporterId,
  reportedId: r.reportedId,
  reason:     r.reason as ReportReason,
  details:    r.details,
  messageId:  r.messageId,
  status:     r.status as Report['status'],
  createdAt:  r.createdAt.toISOString(),
});

export default class ReportStore {
  static async create(params: {
    reporterId: string;
    reportedId: string;
    reason: ReportReason;
    details?: string;
    messageId?: string;
  }): Promise<Report> {
    const row = await prisma.report.create({
      data: {
        reporterId: params.reporterId,
        reportedId: params.reportedId,
        reason:     params.reason,
        details:    params.details ?? null,
        messageId:  params.messageId ?? null,
      },
    });
    return toReport(row);
  }

  static async listByReporter(reporterId: string): Promise<Report[]> {
    const rows = await prisma.report.findMany({
      where:   { reporterId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toReport);
  }

  static async findById(id: string): Promise<Report | null> {
    const row = await prisma.report.findUnique({ where: { id } });
    return row ? toReport(row) : null;
  }

  // Admin moderation queue — all reports, optionally filtered by status.
  static async listAll(status?: Report['status'], limit = 50): Promise<Report[]> {
    const rows = await prisma.report.findMany({
      where:   status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take:    limit,
    });
    return rows.map(toReport);
  }

  static async setStatus(id: string, status: Report['status']): Promise<Report | null> {
    try {
      const row = await prisma.report.update({ where: { id }, data: { status } });
      return toReport(row);
    } catch {
      return null;
    }
  }
}
