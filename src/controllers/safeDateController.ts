import { Request, Response } from 'express';
import * as safeDateService from '../services/safeDateService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';
import { SafeDateLocation } from '../types';

export const createDate = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const { location, scheduledAt, checkinDueAt, trustedContactIds, withUserId, matchId } = req.body as {
    location?: SafeDateLocation; scheduledAt?: string; checkinDueAt?: string;
    trustedContactIds?: string[]; withUserId?: string; matchId?: string;
  };

  const date = await safeDateService.createDate(userId, {
    location: location ?? { label: '' },
    scheduledAt: scheduledAt ?? '',
    checkinDueAt: checkinDueAt ?? '',
    trustedContactIds: trustedContactIds ?? [],
    withUserId, matchId,
  });
  ApiResponse.created(res, { date }, 'Safe-date plan created');
};

export const listDates = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const dates  = await safeDateService.listForUser(userId);
  ApiResponse.success(res, { dates, count: dates.length });
};

export const checkin = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const dateId = req.params.id as string;
  const date   = await safeDateService.checkin(dateId, userId);
  ApiResponse.success(res, { date }, "You're checked in — glad you're safe");
};

export const sos = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const dateId = req.params.id as string;
  const date   = await safeDateService.sos(dateId, userId);
  ApiResponse.success(res, { date }, 'Your trusted contacts have been alerted');
};
