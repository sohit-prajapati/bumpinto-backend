import { Socket } from 'socket.io';
import { verify } from '../../utils/jwt';
import UserStore from '../../models/User';
import { SocketData } from '../../types';

export const socketAuthMiddleware = async (
  socket: Socket,
  next: (err?: Error) => void,
): Promise<void> => {
  try {
    const raw   = socket.handshake.auth?.token as string | undefined;
    const token = raw?.replace(/^Bearer\s+/i, '');

    if (!token) { next(new Error('AUTH_REQUIRED')); return; }

    const result = verify(token);
    if (!result.valid) { next(new Error('AUTH_INVALID')); return; }

    const user = await UserStore.findById(result.payload.id);
    if (!user || !user.isActive) { next(new Error('AUTH_USER_NOT_FOUND')); return; }

    const data      = socket.data as SocketData;
    data.userId     = user.id;
    data.firstName  = user.firstName;
    data.age        = user.age;
    data.city       = user.city;
    data.privacy    = user.privacy;
    data.location   = user.location;

    next();
  } catch {
    next(new Error('AUTH_ERROR'));
  }
};
