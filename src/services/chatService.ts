import ChatStore from '../models/Chat';
import MatchStore from '../models/Match';
import BlockStore from '../models/Block';
import { AppError, ConversationWithUnread, MessageType } from '../types';

export const getOrCreateConversation = async (userId: string, recipientId: string) => {
  if (userId === recipientId) throw new AppError('Cannot start a conversation with yourself', 400);
  if (await BlockStore.isBlockedEitherWay(userId, recipientId))
    throw new AppError('Cannot message this user', 403);
  if (!(await MatchStore.areMatched(userId, recipientId)))
    throw new AppError('You can only message your matches', 403);
  return ChatStore.findOrCreate(userId, recipientId);
};

export const listConversations = async (userId: string): Promise<ConversationWithUnread[]> => {
  const conversations = await ChatStore.listForUser(userId);
  const unreadCounts = await ChatStore.unreadCountsFor(conversations.map((c) => c.id), userId);
  return conversations.map((c) => ({ ...c, unreadCount: unreadCounts[c.id] ?? 0 }));
};

export const getMessages = async (
  conversationId: string,
  userId: string,
  limit: number,
  cursor?: string,
) => {
  const conv = await ChatStore.findById(conversationId);
  if (!conv) throw new AppError('Conversation not found', 404);
  if (!ChatStore.isMember(conv, userId)) throw new AppError('Forbidden', 403);
  return ChatStore.listMessages(conversationId, limit, cursor);
};

export const deleteConversation = async (conversationId: string, userId: string) => {
  const conv = await ChatStore.findById(conversationId);
  if (!conv) throw new AppError('Conversation not found', 404);
  if (!ChatStore.isMember(conv, userId)) throw new AppError('Forbidden', 403);
  await ChatStore.softDelete(conversationId, userId);
};

export const deleteMessage = async (
  conversationId: string,
  messageId: string,
  userId: string,
) => {
  const conv = await ChatStore.findById(conversationId);
  if (!conv) throw new AppError('Conversation not found', 404);
  if (!ChatStore.isMember(conv, userId)) throw new AppError('Forbidden', 403);
  const deleted = await ChatStore.deleteMessage(messageId, userId);
  if (!deleted) throw new AppError('Message not found or not yours', 404);
};

export const sendMessage = async (
  conversationId: string,
  senderId: string,
  content: string,
  type: MessageType = 'text',
  mediaUrl?: string,
) => {
  const conv = await ChatStore.findById(conversationId);
  if (!conv) throw new AppError('Conversation not found', 404);
  if (!ChatStore.isMember(conv, senderId)) throw new AppError('Forbidden', 403);

  // Match-gate: messaging is only allowed while an active match exists and
  // neither user has blocked the other. Independent checks — run concurrently
  // to save a DB round-trip (meaningful on a high-latency pooled connection).
  const recipientId = ChatStore.otherUserId(conv, senderId);
  const [blocked, matched] = await Promise.all([
    BlockStore.isBlockedEitherWay(senderId, recipientId),
    MatchStore.areMatched(senderId, recipientId),
  ]);
  if (blocked) throw new AppError('Cannot message this user', 403);
  if (!matched) throw new AppError('You can only message your matches', 403);

  const message = await ChatStore.createMessage(conversationId, senderId, content, type, mediaUrl);
  return { message, recipientId };
};

export const markRead = async (conversationId: string, userId: string) => {
  const conv = await ChatStore.findById(conversationId);
  if (!conv) throw new AppError('Conversation not found', 404);
  if (!ChatStore.isMember(conv, userId)) throw new AppError('Forbidden', 403);
  const readAt = await ChatStore.markRead(conversationId, userId);
  const recipientId = ChatStore.otherUserId(conv, userId);
  return { readAt, recipientId };
};
