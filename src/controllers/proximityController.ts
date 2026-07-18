import { Request, Response } from 'express';
import * as proximityService from '../services/proximityService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';

export const getCrossedPaths = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const limit  = Math.min(parseInt((req.query.limit as string) ?? '20', 10) || 20, 50);
  const paths  = await proximityService.getCrossedPaths(userId, limit);
  ApiResponse.success(res, { paths, count: paths.length });
};
