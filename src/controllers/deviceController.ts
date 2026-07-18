import { Request, Response } from 'express';
import * as notificationService from '../services/notificationService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';
import { DevicePlatform } from '../types';

export const registerDevice = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const { token, platform } = req.body as { token?: string; platform?: DevicePlatform };
  if (!platform) { ApiResponse.badRequest(res, '"platform" is required'); return; }

  const device = await notificationService.registerDevice(userId, token ?? '', platform);
  ApiResponse.created(res, { device }, 'Device registered');
};

export const unregisterDevice = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const token  = req.params.token as string;
  await notificationService.unregisterDevice(userId, token);
  ApiResponse.success(res, null, 'Device unregistered');
};
