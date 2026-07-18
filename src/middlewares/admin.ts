import { NextFunction, Request, Response } from 'express';
import { isAdminEmail } from '../config/env';
import UserStore from '../models/User';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from './auth';

export const requireAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId = (req as AuthRequest).userId;
    const user = await UserStore.findById(userId);
    if (!user || !isAdminEmail(user.email)) {
      ApiResponse.error(res, 'Admin access required', 403);
      return;
    }
    next();
  } catch {
    ApiResponse.error(res, 'Admin access required', 403);
  }
};
