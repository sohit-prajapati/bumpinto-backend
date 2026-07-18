import { Request, Response } from 'express';
import * as safetyService from '../services/safetyService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';
import { ReportReason } from '../types';

export const block = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const { userId: blockedId } = req.body as { userId?: string };
  if (!blockedId) { ApiResponse.badRequest(res, 'userId is required'); return; }
  await safetyService.block(userId, blockedId);
  ApiResponse.success(res, null, 'User blocked');
};

export const unblock = async (req: Request, res: Response): Promise<void> => {
  const userId    = (req as AuthRequest).userId;
  const blockedId = req.params.userId as string;
  await safetyService.unblock(userId, blockedId);
  ApiResponse.success(res, null, 'User unblocked');
};

export const listBlocked = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const blocked = await safetyService.listBlocked(userId);
  ApiResponse.success(res, { blocked, count: blocked.length });
};

export const report = async (req: Request, res: Response): Promise<void> => {
  const reporterId = (req as AuthRequest).userId;
  const { userId: reportedId, reason, details, messageId } =
    req.body as { userId?: string; reason?: ReportReason; details?: string; messageId?: string };

  if (!reportedId || !reason) {
    ApiResponse.badRequest(res, 'userId and reason are required');
    return;
  }

  const created = await safetyService.report({ reporterId, reportedId, reason, details, messageId });
  ApiResponse.created(res, { report: created }, 'Report submitted');
};

export const listMyReports = async (req: Request, res: Response): Promise<void> => {
  const userId  = (req as AuthRequest).userId;
  const reports = await safetyService.listMyReports(userId);
  ApiResponse.success(res, { reports, count: reports.length });
};
