import { Request, Response } from 'express';
import ApiResponse from '../utils/ApiResponse';
import UserStore from '../models/User';
import * as adminService from '../services/adminService';
import { AuthRequest } from '../middlewares/auth';

const param = (v: unknown): string => (Array.isArray(v) ? v[0] : v) as string;
const adminId = (req: Request): string => (req as AuthRequest).userId;

export const getMe = async (req: Request, res: Response): Promise<void> => {
  const user = await UserStore.findById(adminId(req));
  if (!user) {
    ApiResponse.notFound(res, 'Admin not found');
    return;
  }
  ApiResponse.success(res, UserStore.sanitize(user), 'Admin profile loaded');
};

export const getDashboard = async (_req: Request, res: Response): Promise<void> => {
  const dashboard = await adminService.getDashboard();
  ApiResponse.success(res, dashboard, 'Admin dashboard loaded');
};

export const listUsers = async (req: Request, res: Response): Promise<void> => {
  const { search, limit, offset } = req.query as { search?: string; limit?: string; offset?: string };
  const result = await adminService.listUsers({
    search,
    limit: limit ? Number(limit) : undefined,
    offset: offset ? Number(offset) : undefined,
  });
  ApiResponse.success(res, result, 'Users loaded');
};

export const getUser = async (req: Request, res: Response): Promise<void> => {
  const user = await adminService.getUser(param(req.params.userId));
  ApiResponse.success(res, user, 'User loaded');
};

export const deactivateUser = async (req: Request, res: Response): Promise<void> => {
  const user = await adminService.deactivateUser(adminId(req), param(req.params.userId));
  ApiResponse.success(res, user, 'User deactivated');
};

export const reactivateUser = async (req: Request, res: Response): Promise<void> => {
  const user = await adminService.reactivateUser(adminId(req), param(req.params.userId));
  ApiResponse.success(res, user, 'User reactivated');
};

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
  await adminService.deleteUser(adminId(req), param(req.params.userId));
  ApiResponse.success(res, null, 'User deleted');
};

export const verifyUserPhoto = async (req: Request, res: Response): Promise<void> => {
  const user = await adminService.verifyUserPhoto(adminId(req), param(req.params.userId));
  ApiResponse.success(res, user, 'Photo verified');
};

export const grantPremium = async (req: Request, res: Response): Promise<void> => {
  const { days } = req.body as { days?: number };
  const user = await adminService.grantPremium(adminId(req), param(req.params.userId), days);
  ApiResponse.success(res, user, 'Premium granted');
};

export const revokePremium = async (req: Request, res: Response): Promise<void> => {
  const user = await adminService.revokePremium(adminId(req), param(req.params.userId));
  ApiResponse.success(res, user, 'Premium revoked');
};

export const listReports = async (req: Request, res: Response): Promise<void> => {
  const { status } = req.query as { status?: string };
  const reports = await adminService.listReports(status);
  ApiResponse.success(res, reports, 'Reports loaded');
};

export const setReportStatus = async (req: Request, res: Response): Promise<void> => {
  const { status } = req.body as { status: string };
  const report = await adminService.setReportStatus(adminId(req), param(req.params.reportId), status);
  ApiResponse.success(res, report, 'Report status updated');
};

export const listActions = async (req: Request, res: Response): Promise<void> => {
  const { limit } = req.query as { limit?: string };
  const actions = await adminService.listActions(limit ? Number(limit) : undefined);
  ApiResponse.success(res, actions, 'Admin action log loaded');
};

export const listPendingEvents = async (req: Request, res: Response): Promise<void> => {
  const { limit, offset } = req.query as { limit?: string; offset?: string };
  const result = await adminService.listPendingEvents({
    limit: limit ? Number(limit) : undefined,
    offset: offset ? Number(offset) : undefined,
  });
  ApiResponse.success(res, result, 'Pending events loaded');
};

export const approveEvent = async (req: Request, res: Response): Promise<void> => {
  const event = await adminService.approveEvent(adminId(req), param(req.params.eventId));
  ApiResponse.success(res, { event }, 'Event approved');
};

export const rejectEvent = async (req: Request, res: Response): Promise<void> => {
  const { reason } = req.body as { reason?: string };
  const event = await adminService.rejectEvent(adminId(req), param(req.params.eventId), reason);
  ApiResponse.success(res, { event }, 'Event rejected');
};
