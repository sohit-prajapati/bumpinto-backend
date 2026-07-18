import { Server } from 'socket.io';
import logger from '../config/logger';
import { socketAuthMiddleware } from './middleware/authMiddleware';
import chatHandler from './handlers/chatHandler';
import { locationHandler } from './handlers/locationHandler';
import registerWebrtcHandlers from './webrtcHandler';
import { markOnline, markOffline } from './presence';
import MatchStore from '../models/Match';
import UserStore from '../models/User';
import { SocketData } from '../types';

const userRoom = (userId: string) => `user:${userId}`;

// Tell every active match that this user's online status just changed.
const broadcastPresence = async (
  io: Server,
  userId: string,
  online: boolean,
  lastSeen?: string,
): Promise<void> => {
  const matches = await MatchStore.listForUser(userId);
  const otherIds = matches.map((m) => MatchStore.otherUserId(m, userId));
  for (const otherId of otherIds) {
    io.to(userRoom(otherId)).emit('presence:update', { userId, online, lastSeen });
  }
};

const registerSocketHandlers = (io: Server): void => {
  io.use(socketAuthMiddleware);

  io.on('connection', (socket) => {
    const { userId, firstName, privacy } = socket.data as SocketData;
    logger.info(`Socket connected: ${socket.id}  user: ${firstName} (${userId})`);

    // Every socket joins a personal room so chat messages can be delivered
    // without the user having to explicitly join individual conversation rooms
    socket.join(userRoom(userId));

    if (markOnline(userId) && !privacy.hideOnlineStatus) {
      broadcastPresence(io, userId, true).catch((err: Error) =>
        logger.warn(`presence broadcast (online) failed: ${err.message}`),
      );
    }

    chatHandler(io, socket);
    locationHandler(io, socket);
    registerWebrtcHandlers(io, socket, userId);

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}  user: ${userId}`);

      if (markOffline(userId)) {
        const lastSeen = new Date().toISOString();
        UserStore.update(userId, { lastSeen }).catch((err: Error) =>
          logger.warn(`lastSeen update failed: ${err.message}`),
        );
        if (!privacy.hideOnlineStatus) {
          broadcastPresence(io, userId, false, lastSeen).catch((err: Error) =>
            logger.warn(`presence broadcast (offline) failed: ${err.message}`),
          );
        }
      }
    });
  });
};

export default registerSocketHandlers;
