import prisma from '../config/database';
import EventStore from '../models/Event';
import EventRegistrationStore from '../models/EventRegistration';
import UserStore from '../models/User';
import { isPremium } from './billingService';
import { sendEventRegistrationConfirmation } from './emailService';
import {
  EVENT_CATEGORIES, EVENT_TITLE_MAX, EVENT_DESCRIPTION_MIN, EVENT_DESCRIPTION_MAX,
  EVENT_MIN_CAPACITY, EVENT_MAX_CAPACITY,
} from '../config/constants';
import { AppError, Event, EventCategory, EventLocation, EventRegistration, EventWithHost } from '../types';

const withHost = async (event: Event, viewerId: string): Promise<EventWithHost> => {
  const host = await UserStore.findById(event.hostId);
  if (!host) throw new AppError('Host not found', 404);

  const registration = await EventRegistrationStore.findByEventAndUser(event.id, viewerId);
  const myRegistration = registration && registration.status !== 'cancelled'
    ? {
        status: registration.status,
        waitlistPosition: registration.status === 'waitlisted'
          ? await EventRegistrationStore.waitlistPosition(event.id, new Date(registration.createdAt))
          : null,
      }
    : null;

  return {
    ...event,
    host: UserStore.sanitize(host),
    seatsAvailable: Math.max(0, event.capacity - event.seatsTaken),
    myRegistration,
  };
};

export const createEvent = async (hostId: string, body: {
  title?: string; description?: string; category?: EventCategory; location?: EventLocation;
  photoUrl?: string; startsAt?: string; endsAt?: string; capacity?: number;
}): Promise<Event> => {
  const host = await UserStore.findById(hostId);
  if (!host) throw new AppError('User not found', 404);
  if (!isPremium(host)) throw new AppError('Hosting events is a premium feature — subscribe to host one', 403);

  const title = body.title?.trim() ?? '';
  if (!title || title.length > EVENT_TITLE_MAX)
    throw new AppError(`"title" is required and must be at most ${EVENT_TITLE_MAX} characters`, 400);

  const description = body.description?.trim() ?? '';
  if (description.length < EVENT_DESCRIPTION_MIN || description.length > EVENT_DESCRIPTION_MAX)
    throw new AppError(`"description" must be between ${EVENT_DESCRIPTION_MIN} and ${EVENT_DESCRIPTION_MAX} characters`, 400);

  if (!body.category || !(EVENT_CATEGORIES as readonly string[]).includes(body.category))
    throw new AppError(`"category" must be one of: ${EVENT_CATEGORIES.join(', ')}`, 400);

  if (!body.location?.label?.trim() || !body.location?.city?.trim())
    throw new AppError('"location.label" and "location.city" are required', 400);

  const startsAt = new Date(body.startsAt ?? '');
  if (isNaN(startsAt.getTime())) throw new AppError('"startsAt" must be a valid date', 400);
  if (startsAt <= new Date()) throw new AppError('"startsAt" must be in the future', 400);

  let endsAt: Date | undefined;
  if (body.endsAt) {
    endsAt = new Date(body.endsAt);
    if (isNaN(endsAt.getTime())) throw new AppError('"endsAt" must be a valid date', 400);
    if (endsAt <= startsAt) throw new AppError('"endsAt" must be after "startsAt"', 400);
  }

  const capacity = Number(body.capacity);
  if (!Number.isInteger(capacity) || capacity < EVENT_MIN_CAPACITY || capacity > EVENT_MAX_CAPACITY)
    throw new AppError(`"capacity" must be an integer between ${EVENT_MIN_CAPACITY} and ${EVENT_MAX_CAPACITY}`, 400);

  return EventStore.create({
    hostId, title, description, category: body.category, location: body.location,
    photoUrl: body.photoUrl, startsAt, endsAt, capacity,
  });
};

export const listEvents = async (viewerId: string, params: { city?: string; limit?: number; offset?: number }): Promise<{ events: EventWithHost[]; count: number }> => {
  let city = params.city;
  if (!city) {
    const viewer = await UserStore.findById(viewerId);
    city = viewer?.city;
  }
  const { events, count } = await EventStore.list({ city, limit: params.limit, offset: params.offset });
  return { events: await Promise.all(events.map((e) => withHost(e, viewerId))), count };
};

export const listMyEvents = async (userId: string): Promise<{ hosted: EventWithHost[]; registered: EventWithHost[] }> => {
  const [hosted, myRegistrations] = await Promise.all([
    EventStore.listHostedBy(userId),
    EventRegistrationStore.listForUser(userId),
  ]);

  const registeredEvents = (await Promise.all(
    myRegistrations.map((r) => EventStore.findById(r.eventId)),
  )).filter((e): e is Event => e !== null);

  return {
    hosted: await Promise.all(hosted.map((e) => withHost(e, userId))),
    registered: await Promise.all(registeredEvents.map((e) => withHost(e, userId))),
  };
};

export const getEvent = async (eventId: string, viewerId: string): Promise<EventWithHost> => {
  const event = await EventStore.findById(eventId);
  if (!event) throw new AppError('Event not found', 404);
  // Pending/rejected events are only visible to their host — everyone else gets a 404
  // rather than a 403, matching the "not found" idiom used elsewhere for hidden resources.
  if ((event.status === 'pending' || event.status === 'rejected') && event.hostId !== viewerId)
    throw new AppError('Event not found', 404);
  return withHost(event, viewerId);
};

export const cancelEvent = async (eventId: string, hostId: string): Promise<Event> => {
  const event = await EventStore.findById(eventId);
  if (!event || event.hostId !== hostId) throw new AppError('Event not found', 404);
  if (event.status !== 'upcoming' && event.status !== 'pending')
    throw new AppError(`Event is already ${event.status}`, 400);
  return EventStore.setStatus(eventId, 'cancelled');
};

export const registerForEvent = async (eventId: string, userId: string): Promise<EventRegistration> => {
  const event = await EventStore.findById(eventId);
  if (!event) throw new AppError('Event not found', 404);
  if ((event.status === 'pending' || event.status === 'rejected') && event.hostId !== userId)
    throw new AppError('Event not found', 404);
  if (event.status !== 'upcoming') throw new AppError('This event is no longer open for registration', 400);
  if (event.hostId === userId) throw new AppError('You are hosting this event', 400);

  const existing = await EventRegistrationStore.findByEventAndUser(eventId, userId);
  if (existing && existing.status !== 'cancelled')
    throw new AppError('You already registered for this event', 409);

  const claimed = await EventStore.claimSeat(eventId, event.capacity);
  const registration = await EventRegistrationStore.upsertActive(eventId, userId, claimed ? 'registered' : 'waitlisted');

  const registrant = await UserStore.findById(userId);
  if (registrant?.email) {
    const waitlistPosition = registration.status === 'waitlisted'
      ? await EventRegistrationStore.waitlistPosition(eventId, new Date(registration.createdAt))
      : null;
    sendEventRegistrationConfirmation(registrant.email, registrant.firstName, {
      title: event.title, startsAt: event.startsAt, location: event.location,
      status: registration.status === 'waitlisted' ? 'waitlisted' : 'registered',
      waitlistPosition,
    }).catch(() => {});
  }

  return registration;
};

export const cancelRegistration = async (eventId: string, userId: string): Promise<void> => {
  const reg = await EventRegistrationStore.findByEventAndUser(eventId, userId);
  if (!reg || reg.status === 'cancelled') throw new AppError('You are not registered for this event', 404);

  if (reg.status === 'waitlisted') {
    await EventRegistrationStore.setStatus(reg.id, 'cancelled');
    return;
  }

  // Freeing a confirmed seat — promote the earliest waitlisted registrant atomically,
  // or just release the seat if nobody's waiting. seatsTaken is unchanged on promotion
  // (same seat, new occupant), so no separate increment/decrement is needed there.
  const nextInLine = await EventRegistrationStore.findEarliestWaitlisted(eventId);
  if (nextInLine) {
    await prisma.$transaction([
      prisma.eventRegistration.update({ where: { id: reg.id }, data: { status: 'cancelled' } }),
      prisma.eventRegistration.update({ where: { id: nextInLine.id }, data: { status: 'registered' } }),
    ]);
  } else {
    await prisma.$transaction([
      prisma.eventRegistration.update({ where: { id: reg.id }, data: { status: 'cancelled' } }),
      prisma.event.update({ where: { id: eventId }, data: { seatsTaken: { decrement: 1 } } }),
    ]);
  }
};
