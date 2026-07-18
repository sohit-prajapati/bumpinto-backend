import prisma from '../config/database';
import ChatStore from '../models/Chat';
import MatchStore from '../models/Match';
import PhotoRevealStore from '../models/PhotoReveal';
import { PHOTO_REVEAL_MESSAGE_THRESHOLD } from '../config/constants';
import { AppError, RevealStatus } from '../types';

export const getRevealStatus = async (matchId: string, userId: string): Promise<RevealStatus> => {
  const match = await MatchStore.findById(matchId);
  if (!match || !MatchStore.isMember(match, userId)) throw new AppError('Match not found', 404);
  if (!match.conversationId) throw new AppError('Match not found', 404);

  const [messageCount, reveals] = await Promise.all([
    prisma.message.count({ where: { conversationId: match.conversationId, deletedAt: null } }),
    PhotoRevealStore.findForMatch(matchId),
  ]);

  const otherId = MatchStore.otherUserId(match, userId);
  const myRevealed = reveals.some((r) => r.userId === userId);
  const theirRevealed = reveals.some((r) => r.userId === otherId);

  return {
    messageCount,
    threshold: PHOTO_REVEAL_MESSAGE_THRESHOLD,
    eligible: messageCount >= PHOTO_REVEAL_MESSAGE_THRESHOLD,
    myRevealed,
    theirRevealed,
  };
};

export const revealPhoto = async (
  conversationId: string,
  userId: string,
): Promise<{ matchId: string; revealedAt: string; recipientId: string }> => {
  const conv = await ChatStore.findById(conversationId);
  if (!conv) throw new AppError('Conversation not found', 404);
  if (!ChatStore.isMember(conv, userId)) throw new AppError('Forbidden', 403);

  const match = await MatchStore.findBetween(conv.userAId, conv.userBId);
  if (!match || !match.active) throw new AppError('You are not matched', 403);

  const count = await prisma.message.count({ where: { conversationId, deletedAt: null } });
  if (count < PHOTO_REVEAL_MESSAGE_THRESHOLD)
    throw new AppError(`Reveal unlocks after ${PHOTO_REVEAL_MESSAGE_THRESHOLD} messages`, 403);

  const reveal = await PhotoRevealStore.reveal(match.id, userId);
  return { matchId: match.id, revealedAt: reveal.revealedAt, recipientId: ChatStore.otherUserId(conv, userId) };
};
