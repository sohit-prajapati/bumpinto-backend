import prisma from '../config/database';
import { EventRegistration, EventRegistrationStatus } from '../types';

type PrismaEventRegistration = Awaited<ReturnType<typeof prisma.eventRegistration.findUniqueOrThrow>>;

const toRegistration = (r: PrismaEventRegistration): EventRegistration => ({
  id:        r.id,
  eventId:   r.eventId,
  userId:    r.userId,
  status:    r.status as EventRegistrationStatus,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

export default class EventRegistrationStore {
  // Creates a fresh registration, or flips an existing cancelled row back to
  // active — re-registering after cancelling reuses the row rather than
  // violating the @@unique([eventId, userId]) constraint.
  static async upsertActive(eventId: string, userId: string, status: EventRegistrationStatus): Promise<EventRegistration> {
    const row = await prisma.eventRegistration.upsert({
      where:  { eventId_userId: { eventId, userId } },
      create: { eventId, userId, status },
      update: { status },
    });
    return toRegistration(row);
  }

  static async findByEventAndUser(eventId: string, userId: string): Promise<EventRegistration | null> {
    const row = await prisma.eventRegistration.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });
    return row ? toRegistration(row) : null;
  }

  static async findEarliestWaitlisted(eventId: string): Promise<EventRegistration | null> {
    const row = await prisma.eventRegistration.findFirst({
      where:   { eventId, status: 'waitlisted' },
      orderBy: { createdAt: 'asc' },
    });
    return row ? toRegistration(row) : null;
  }

  // 1-based position in the waitlist queue, computed on read to avoid renumbering on cancellation.
  static async waitlistPosition(eventId: string, createdAt: Date): Promise<number> {
    const aheadCount = await prisma.eventRegistration.count({
      where: { eventId, status: 'waitlisted', createdAt: { lt: createdAt } },
    });
    return aheadCount + 1;
  }

  static async listForEvent(eventId: string, status?: EventRegistrationStatus): Promise<EventRegistration[]> {
    const rows = await prisma.eventRegistration.findMany({
      where:   { eventId, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toRegistration);
  }

  static async listForUser(userId: string): Promise<EventRegistration[]> {
    const rows = await prisma.eventRegistration.findMany({
      where:   { userId, status: { not: 'cancelled' } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toRegistration);
  }

  static async setStatus(id: string, status: EventRegistrationStatus): Promise<EventRegistration> {
    const row = await prisma.eventRegistration.update({ where: { id }, data: { status } });
    return toRegistration(row);
  }
}
