import { Server, Socket } from 'socket.io';
import ChatStore from '../models/Chat';
import logger from '../config/logger';

export default function registerWebrtcHandlers(io: Server, socket: Socket, userId: string) {
  
  // Helper to verify users can actually talk (must have an active conversation/match)
  const verifyCanCall = async (conversationId: string, targetUserId: string): Promise<boolean> => {
    try {
      const chat = await ChatStore.findById(conversationId);
      if (!chat) return false;
      const participants = [chat.userAId, chat.userBId];
      return participants.includes(userId) && participants.includes(targetUserId);
    } catch (e) {
      return false;
    }
  };

  // 1. User A initiates a call (sends WebRTC Offer)
  socket.on('webrtc:call-offer', async (data: { targetUserId: string, conversationId: string, offer: any, isVideo: boolean }) => {
    const { targetUserId, conversationId, offer, isVideo } = data;
    
    if (!(await verifyCanCall(conversationId, targetUserId))) {
      socket.emit('webrtc:error', { message: 'Cannot call this user.' });
      return;
    }

    logger.info(`Call initiated: ${userId} -> ${targetUserId} (Video: ${isVideo})`);
    
    // Route the offer to the target user's private room
    io.to(`user:${targetUserId}`).emit('webrtc:incoming-call', {
      callerId: userId,
      conversationId,
      offer,
      isVideo
    });
  });

  // 2. User B answers the call (sends WebRTC Answer)
  socket.on('webrtc:call-answer', async (data: { callerId: string, conversationId: string, answer: any }) => {
    const { callerId, conversationId, answer } = data;
    
    if (!(await verifyCanCall(conversationId, callerId))) return;

    logger.info(`Call answered: ${userId} -> ${callerId}`);

    // Route the answer back to the original caller
    io.to(`user:${callerId}`).emit('webrtc:call-answered', {
      answererId: userId,
      conversationId,
      answer
    });
  });

  // 3. Ice Candidate Exchange (How the devices find each other through NATs)
  socket.on('webrtc:ice-candidate', async (data: { targetUserId: string, conversationId: string, candidate: any }) => {
    const { targetUserId, conversationId, candidate } = data;
    
    // Pass the ICE candidate directly to the other user
    io.to(`user:${targetUserId}`).emit('webrtc:ice-candidate', {
      senderId: userId,
      conversationId,
      candidate
    });
  });

  // 4. User rejects an incoming call
  socket.on('webrtc:call-reject', (data: { callerId: string, conversationId: string }) => {
    logger.info(`Call rejected: ${userId} -> ${data.callerId}`);
    io.to(`user:${data.callerId}`).emit('webrtc:call-rejected', {
      rejecterId: userId,
      conversationId: data.conversationId
    });
  });

  // 5. Either user ends an active call
  socket.on('webrtc:call-end', (data: { targetUserId: string, conversationId: string }) => {
    logger.info(`Call ended by ${userId}`);
    io.to(`user:${data.targetUserId}`).emit('webrtc:call-ended', {
      enderId: userId,
      conversationId: data.conversationId
    });
  });
}
