import { Request, Response, NextFunction } from 'express';
import { verify } from '../utils/jwt';
import UserStore from '../models/User';
import ApiResponse from '../utils/ApiResponse';

export interface AuthRequest extends Request {
  userId: string;
}

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const raw   = req.headers.authorization;
    const token = raw?.replace(/^Bearer\s+/i, '');
    if (!token) { ApiResponse.unauthorized(res); return; }

    const result = verify(token);
    if (!result.valid) { ApiResponse.unauthorized(res, 'Invalid token'); return; }

    const user = await UserStore.findById(result.payload.id);
    if (!user || !user.isActive) { ApiResponse.unauthorized(res, 'User not found'); return; }

    (req as AuthRequest).userId = user.id;
    next();
  } catch {
    ApiResponse.unauthorized(res);
  }
};
