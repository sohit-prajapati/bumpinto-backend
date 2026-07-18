import { Request, Response } from 'express';
import * as userService from '../services/userService';
import { getCompatibilityBetween } from '../services/compatibilityService';
import * as profileViewService from '../services/profileViewService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';
import { filterOnline } from '../sockets/presence';
import UserStore from '../models/User';

export const getMe = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const user = await userService.getMe(userId);
  ApiResponse.success(res, { user });
};

export const updatePrivacy = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const user = await userService.updatePrivacy(userId, req.body as Record<string, unknown>);
  ApiResponse.success(res, { user }, 'Privacy settings updated');
};

export const deleteAccount = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  await userService.deleteAccount(userId);
  ApiResponse.success(res, null, 'Your account and all associated data have been permanently deleted');
};

export const getCompatibility = async (req: Request, res: Response): Promise<void> => {
  const userId   = (req as AuthRequest).userId;
  const targetId = req.params.id as string;
  const result   = await getCompatibilityBetween(userId, targetId);
  ApiResponse.success(res, result);
};

export const listViewers = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const result = await profileViewService.listViewers(userId);
  ApiResponse.success(res, result);
};

export const viewProfile = async (req: Request, res: Response): Promise<void> => {
  const userId   = (req as AuthRequest).userId;
  const targetId = req.params.id as string;
  const user     = await profileViewService.viewProfile(userId, targetId);
  ApiResponse.success(res, { user });
};

// Initial online snapshot for a set of users (subsequent changes arrive over the
// `presence:update` socket event) — e.g. `?userIds=a,b,c`.
export const getPresence = async (req: Request, res: Response): Promise<void> => {
  const ids = ((req.query.userIds as string | undefined) ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (ids.length === 0) { ApiResponse.success(res, { online: [] }); return; }

  const candidates = filterOnline(ids);
  const users = candidates.length ? await UserStore.findManyByIds(candidates) : [];
  const online = users.filter((u) => !u.privacy.hideOnlineStatus).map((u) => u.id);

  ApiResponse.success(res, { online });
};
