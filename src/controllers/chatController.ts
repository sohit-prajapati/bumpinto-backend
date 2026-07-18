import { Request, Response } from 'express';
import * as chatService from '../services/chatService';
import ApiResponse from '../utils/ApiResponse';
import { AuthRequest } from '../middlewares/auth';

export const startConversation = async (req: Request, res: Response): Promise<void> => {
  const userId      = (req as AuthRequest).userId;
  const { recipientId } = req.body as { recipientId?: string };
  if (!recipientId) { ApiResponse.badRequest(res, 'recipientId is required'); return; }
  const conversation = await chatService.getOrCreateConversation(userId, recipientId);
  ApiResponse.success(res, { conversation });
};

export const listConversations = async (req: Request, res: Response): Promise<void> => {
  const userId       = (req as AuthRequest).userId;
  const conversations = await chatService.listConversations(userId);
  ApiResponse.success(res, { conversations });
};

export const getMessages = async (req: Request, res: Response): Promise<void> => {
  const userId         = (req as AuthRequest).userId;
  const conversationId = req.params.conversationId as string;
  const limit  = Math.min(parseInt((req.query.limit as string) ?? '30', 10) || 30, 100);
  const cursor = req.query.cursor as string | undefined;
  const messages = await chatService.getMessages(conversationId, userId, limit, cursor);
  const nextCursor = messages.length === limit ? messages[0].id : null;
  ApiResponse.success(res, { messages, nextCursor });
};

export const deleteConversation = async (req: Request, res: Response): Promise<void> => {
  const userId         = (req as AuthRequest).userId;
  const conversationId = req.params.conversationId as string;
  await chatService.deleteConversation(conversationId, userId);
  ApiResponse.success(res, null, 'Conversation deleted');
};

export const deleteMessage = async (req: Request, res: Response): Promise<void> => {
  const userId         = (req as AuthRequest).userId;
  const conversationId = req.params.conversationId as string;
  const messageId      = req.params.messageId as string;
  await chatService.deleteMessage(conversationId, messageId, userId);
  ApiResponse.success(res, null, 'Message deleted');
};
