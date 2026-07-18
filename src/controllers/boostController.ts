import { Request, Response } from 'express';
import * as boostService from '../services/boostService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';

export const activate = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const status = await boostService.activate(userId);
  ApiResponse.success(res, status, "You're boosted — enjoy the spotlight");
};

export const getStatus = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const status = await boostService.getStatus(userId);
  ApiResponse.success(res, status);
};
