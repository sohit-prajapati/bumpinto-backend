import prisma from '../config/database';
import { Prisma } from '@prisma/client';
import { Event, EventCategory, EventStatus, EventLocation } from '../types';

type PrismaEvent = Awaited<ReturnType<typeof prisma.event.findUniqueOrThrow>>;

const asInput = <T>(v: T): Prisma.InputJsonValue => v as unknown as Prisma.InputJsonValue;
const fromJson = <T>(v: unknown): T => v as unknown as T;

const toEvent = (e: PrismaEvent): Event => ({
  id:          e.id,
  hostId:      e.hostId,
  title:       e.title,
  description: e.description,
  category:    e.category as EventCategory,
  location:    fromJson<EventLocation>(e.location),
  photoUrl:    e.photoUrl ?? null,
  startsAt:    e.startsAt.toISOString(),
  endsAt:      e.endsAt ? e.endsAt.toISOString() : null,
  capacity:    e.capacity,
  seatsTaken:  e.seatsTaken,
  status:      e.status as EventStatus,
  createdAt:   e.createdAt.toISOString(),
  updatedAt:   e.updatedAt.toISOString(),
});

export default class EventStore {
  static async create(data: {
    hostId: string; title: string; description: string; category: EventCategory;
    location: EventLocation; photoUrl?: string; startsAt: Date; endsAt?: Date; capacity: number;
  }): Promise<Event> {
    const row = await prisma.event.create({
      data: {
        hostId:      data.hostId,
        title:       data.title,
        description: data.description,
        category:    data.category,
        location:    asInput(data.location),
        photoUrl:    data.photoUrl,
        startsAt:    data.startsAt,
        endsAt:      data.endsAt,
        capacity:    data.capacity,
        status:      'pending', // hidden from browse until an admin approves it
      },
    });
    return toEvent(row);
  }

  static async listByStatus(status: EventStatus, params: { limit?: number; offset?: number } = {}): Promise<{ events: Event[]; count: number }> {
    const where: Prisma.EventWhereInput = { status };
    const [rows, count] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        take:    params.limit ?? 50,
        skip:    params.offset ?? 0,
      }),
      prisma.event.count({ where }),
    ]);
    return { events: rows.map(toEvent), count };
  }

  static async findById(id: string): Promise<Event | null> {
    const row = await prisma.event.findUnique({ where: { id } });
    return row ? toEvent(row) : null;
  }

  static async list(params: { city?: string; limit?: number; offset?: number }): Promise<{ events: Event[]; count: number }> {
    const where: Prisma.EventWhereInput = {
      status:   'upcoming',
      startsAt: { gte: new Date() },
      ...(params.city ? { location: { path: ['city'], equals: params.city } } : {}),
    };
    const [rows, count] = await Promise.all([
      prisma.event.findMany({
        where,
        orderBy: { startsAt: 'asc' },
        take:    params.limit ?? 50,
        skip:    params.offset ?? 0,
      }),
      prisma.event.count({ where }),
    ]);
    return { events: rows.map(toEvent), count };
  }

  static async listHostedBy(hostId: string): Promise<Event[]> {
    const rows = await prisma.event.findMany({
      where:   { hostId },
      orderBy: { startsAt: 'desc' },
    });
    return rows.map(toEvent);
  }

  // Atomic seat claim — succeeds only if there's still room, avoiding an overbooking race.
  static async claimSeat(eventId: string, capacity: number): Promise<boolean> {
    const result = await prisma.event.updateMany({
      where: { id: eventId, seatsTaken: { lt: capacity } },
      data:  { seatsTaken: { increment: 1 } },
    });
    return result.count === 1;
  }

  static async releaseSeat(eventId: string): Promise<void> {
    await prisma.event.update({
      where: { id: eventId },
      data:  { seatsTaken: { decrement: 1 } },
    });
  }

  static async setStatus(id: string, status: EventStatus): Promise<Event> {
    const row = await prisma.event.update({ where: { id }, data: { status } });
    return toEvent(row);
  }
}
