import { Request, Response } from 'express';
import * as matchService from '../services/matchService';
import { generateIcebreaker } from '../services/icebreakerService';
import * as revealService from '../services/revealService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';
import { SwipeAction } from '../types';

export const getDiscovery = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const limit  = Math.min(parseInt((req.query.limit as string) ?? '20', 10) || 20, 50);
  const offset = Math.max(parseInt((req.query.offset as string) ?? '0', 10) || 0, 0);
  const profiles = await matchService.getDiscovery(userId, limit, offset);
  ApiResponse.success(res, { profiles, count: profiles.length });
};

export const swipe = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const { targetId, action } = req.body as { targetId?: string; action?: SwipeAction };
  if (!targetId || !action) {
    ApiResponse.badRequest(res, 'targetId and action are required');
    return;
  }
  const result = await matchService.swipe(userId, targetId, action);
  const message = result.matched ? "It's a match! 🎉" : 'Swipe recorded';
  ApiResponse.success(res, result, message);
};

export const rewind = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const result = await matchService.rewind(userId);
  ApiResponse.success(res, result, 'Last swipe undone');
};

export const listMatches = async (req: Request, res: Response): Promise<void> => {
  const userId  = (req as AuthRequest).userId;
  const matches = await matchService.listMatches(userId);
  ApiResponse.success(res, { matches, count: matches.length });
};

export const unmatch = async (req: Request, res: Response): Promise<void> => {
  const userId  = (req as AuthRequest).userId;
  const matchId = req.params.matchId as string;
  await matchService.unmatch(matchId, userId);
  ApiResponse.success(res, null, 'Unmatched');
};

export const likesReceived = async (req: Request, res: Response): Promise<void> => {
  const userId   = (req as AuthRequest).userId;
  const profiles = await matchService.likesReceived(userId);
  ApiResponse.success(res, { profiles, count: profiles.length });
};

export const icebreaker = async (req: Request, res: Response): Promise<void> => {
  const userId  = (req as AuthRequest).userId;
  const matchId = req.params.matchId as string;
  const result  = await generateIcebreaker(matchId, userId);
  ApiResponse.success(res, result);
};

export const getDailyPicks = async (req: Request, res: Response): Promise<void> => {
  const userId = (req as AuthRequest).userId;
  const picks  = await matchService.getDailyPicks(userId);
  ApiResponse.success(res, { picks, count: picks.length });
};

export const getRevealStatus = async (req: Request, res: Response): Promise<void> => {
  const userId  = (req as AuthRequest).userId;
  const matchId = req.params.matchId as string;
  const status  = await revealService.getRevealStatus(matchId, userId);
  ApiResponse.success(res, status);
};
