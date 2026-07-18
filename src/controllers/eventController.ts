import { Request, Response } from 'express';
import * as eventService from '../services/eventService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';
import { EventCategory, EventLocation } from '../types';

const userId = (req: Request): string => (req as AuthRequest).userId;

export const createEvent = async (req: Request, res: Response): Promise<void> => {
  const { title, description, category, location, photoUrl, startsAt, endsAt, capacity } = req.body as {
    title?: string; description?: string; category?: EventCategory; location?: EventLocation;
    photoUrl?: string; startsAt?: string; endsAt?: string; capacity?: number;
  };
  const event = await eventService.createEvent(userId(req), {
    title, description, category, location, photoUrl, startsAt, endsAt, capacity,
  });
  ApiResponse.created(res, { event }, 'Event created');
};

export const listEvents = async (req: Request, res: Response): Promise<void> => {
  const { city, limit, offset } = req.query as { city?: string; limit?: string; offset?: string };
  const result = await eventService.listEvents(userId(req), {
    city,
    limit: limit ? Number(limit) : undefined,
    offset: offset ? Number(offset) : undefined,
  });
  ApiResponse.success(res, result);
};

export const listMyEvents = async (req: Request, res: Response): Promise<void> => {
  const result = await eventService.listMyEvents(userId(req));
  ApiResponse.success(res, result);
};

export const getEvent = async (req: Request, res: Response): Promise<void> => {
  const event = await eventService.getEvent(req.params.id as string, userId(req));
  ApiResponse.success(res, { event });
};

export const register = async (req: Request, res: Response): Promise<void> => {
  const registration = await eventService.registerForEvent(req.params.id as string, userId(req));
  ApiResponse.created(res, { registration }, registration.status === 'waitlisted'
    ? "Event is full — you've been added to the waitlist"
    : "You're registered");
};

export const cancelRegistration = async (req: Request, res: Response): Promise<void> => {
  await eventService.cancelRegistration(req.params.id as string, userId(req));
  ApiResponse.success(res, null, 'Registration cancelled');
};

export const cancelEvent = async (req: Request, res: Response): Promise<void> => {
  const event = await eventService.cancelEvent(req.params.id as string, userId(req));
  ApiResponse.success(res, { event }, 'Event cancelled');
};
