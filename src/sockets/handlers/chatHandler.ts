import { Server, Socket } from 'socket.io';
import ChatStore from '../../models/Chat';
import * as chatService from '../../services/chatService';
import * as notificationService from '../../services/notificationService';
import * as revealService from '../../services/revealService';
import logger from '../../config/logger';
import { SocketData, MessageType } from '../../types';

const userRoom = (userId: string) => `user:${userId}`;

function emitError(socket: Socket, event: string, message: string): void {
  socket.emit('chat:error', { event, message });
}

const chatHandler = (io: Server, socket: Socket): void => {
  const { userId, firstName } = socket.data as SocketData;

  // ── chat:send ──────────────────────────────────────────────────────────────
  // payload: { conversationId, content, type?, mediaUrl? }
  // emits:   chat:message  → sender + recipient via personal rooms
  socket.on('chat:send', async (payload: unknown) => {
    const { conversationId, content, type, mediaUrl } =
      payload as { conversationId?: string; content?: string; type?: string; mediaUrl?: string };

    if (!conversationId || !content?.trim()) {
      emitError(socket, 'chat:send', 'conversationId and content are required');
      return;
    }

    try {
      const { message, recipientId } = await chatService.sendMessage(
        conversationId,
        userId,
        content.trim(),
        (type as MessageType) ?? 'text',
        mediaUrl,
      );

      const packet = { message };
      io.to(userRoom(recipientId)).emit('chat:message', packet);
      io.to(userRoom(userId)).emit('chat:message', packet);     // multi-device echo

      notificationService.notifyMessage(recipientId, firstName, content.trim().slice(0, 120))
        .catch((err: Error) => logger.warn(`message push notification failed: ${err.message}`));

      logger.debug(`chat:send  ${firstName} → conv ${conversationId}`);
    } catch (err) {
      emitError(socket, 'chat:send', (err as Error).message);
    }
  });

  // ── chat:typing ────────────────────────────────────────────────────────────
  // payload: { conversationId }
  // emits:   chat:typing  → recipient personal room
  socket.on('chat:typing', async (payload: unknown) => {
    const { conversationId } = payload as { conversationId?: string };
    if (!conversationId) return;
    try {
      const conv = await ChatStore.findById(conversationId);
      if (!conv || !ChatStore.isMember(conv, userId)) return;
      const recipientId = ChatStore.otherUserId(conv, userId);
      io.to(userRoom(recipientId)).emit('chat:typing', { conversationId, userId, firstName });
    } catch { /* non-critical */ }
  });

  // ── chat:typing:stop ───────────────────────────────────────────────────────
  // payload: { conversationId }
  // emits:   chat:typing:stop  → recipient personal room
  socket.on('chat:typing:stop', async (payload: unknown) => {
    const { conversationId } = payload as { conversationId?: string };
    if (!conversationId) return;
    try {
      const conv = await ChatStore.findById(conversationId);
      if (!conv || !ChatStore.isMember(conv, userId)) return;
      const recipientId = ChatStore.otherUserId(conv, userId);
      io.to(userRoom(recipientId)).emit('chat:typing:stop', { conversationId, userId });
    } catch { /* non-critical */ }
  });

  // ── chat:read ──────────────────────────────────────────────────────────────
  // payload: { conversationId }
  // emits:   chat:read  → the other user's personal room (read receipt)
  socket.on('chat:read', async (payload: unknown) => {
    const { conversationId } = payload as { conversationId?: string };
    if (!conversationId) return;
    try {
      const { readAt, recipientId } = await chatService.markRead(conversationId, userId);
      io.to(userRoom(recipientId)).emit('chat:read', { conversationId, readAt });
      logger.debug(`chat:read  ${firstName} read conv ${conversationId}`);
    } catch (err) {
      emitError(socket, 'chat:read', (err as Error).message);
    }
  });

  // ── chat:delete ────────────────────────────────────────────────────────────
  // payload: { conversationId, messageId }
  // emits:   chat:deleted  → sender + recipient personal rooms
  socket.on('chat:delete', async (payload: unknown) => {
    const { conversationId, messageId } =
      payload as { conversationId?: string; messageId?: string };

    if (!conversationId || !messageId) {
      emitError(socket, 'chat:delete', 'conversationId and messageId are required');
      return;
    }

    try {
      await chatService.deleteMessage(conversationId, messageId, userId);
      const conv = await ChatStore.findById(conversationId);
      const recipientId = conv ? ChatStore.otherUserId(conv, userId) : null;

      const packet = { conversationId, messageId };
      io.to(userRoom(userId)).emit('chat:deleted', packet);
      if (recipientId) io.to(userRoom(recipientId)).emit('chat:deleted', packet);

      logger.debug(`chat:delete  ${firstName} deleted msg ${messageId}`);
    } catch (err) {
      emitError(socket, 'chat:delete', (err as Error).message);
    }
  });

  // ── chat:reveal ────────────────────────────────────────────────────────────
  // payload: { conversationId }
  // emits:   chat:reveal  → sender + recipient personal rooms. Never carries a
  //          photo URL — only the boolean state change; clients re-fetch
  //          (listMatches/reveal-status) to pull the newly-authorized photo.
  socket.on('chat:reveal', async (payload: unknown) => {
    const { conversationId } = payload as { conversationId?: string };
    if (!conversationId) {
      emitError(socket, 'chat:reveal', 'conversationId is required');
      return;
    }
    try {
      const { matchId, revealedAt, recipientId } = await revealService.revealPhoto(conversationId, userId);
      const packet = { conversationId, matchId, revealedBy: userId, revealedAt };
      io.to(userRoom(recipientId)).emit('chat:reveal', packet);
      io.to(userRoom(userId)).emit('chat:reveal', packet);
      logger.debug(`chat:reveal  ${firstName} revealed in conv ${conversationId}`);
    } catch (err) {
      emitError(socket, 'chat:reveal', (err as Error).message);
    }
  });
};

export default chatHandler;
