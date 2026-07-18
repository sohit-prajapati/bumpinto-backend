import { Request, Response } from 'express';
import * as billingService from '../services/billingService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';
import { SubscriptionTier } from '../types';

export const subscribe = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const { tier, days } = req.body as { tier?: SubscriptionTier; days?: number };
  if (!tier) { ApiResponse.badRequest(res, '"tier" is required'); return; }

  const status = await billingService.subscribe(userId, tier, days);
  ApiResponse.success(res, status, `Subscription set to ${status.tier}`);
};

export const cancel = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const status = await billingService.cancel(userId);
  ApiResponse.success(res, status, 'Subscription cancelled');
};

export const getStatus = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const status = await billingService.getStatus(userId);
  ApiResponse.success(res, status);
};
