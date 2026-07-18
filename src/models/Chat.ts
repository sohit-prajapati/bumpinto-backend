import prisma from '../config/database';
import { Conversation, Message, MessageType } from '../types';

type PrismaConversation = Awaited<ReturnType<typeof prisma.conversation.findUniqueOrThrow>>;
type PrismaMessage      = Awaited<ReturnType<typeof prisma.message.findUniqueOrThrow>>;

const toConversation = (c: PrismaConversation): Conversation => ({
  id:            c.id,
  userAId:       c.userAId,
  userBId:       c.userBId,
  lastMessage:   c.lastMessage,
  lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
  deletedByA:    c.deletedByA,
  deletedByB:    c.deletedByB,
  createdAt:     c.createdAt.toISOString(),
  updatedAt:     c.updatedAt.toISOString(),
});

const toMessage = (m: PrismaMessage): Message => ({
  id:              m.id,
  conversationId:  m.conversationId,
  senderId:        m.senderId,
  content:         m.content,
  type:            m.type as MessageType,
  mediaUrl:        m.mediaUrl,
  readAt:          m.readAt?.toISOString() ?? null,
  deletedBySender: m.deletedBySender,
  deletedAt:       m.deletedAt?.toISOString() ?? null,
  createdAt:       m.createdAt.toISOString(),
});

export default class ChatStore {
  // ── Conversations ──────────────────────────────────────────────────────────

  static async findOrCreate(userAId: string, userBId: string): Promise<Conversation> {
    // Canonical ordering so the @@unique constraint always resolves to one row
    const [a, b] = userAId < userBId ? [userAId, userBId] : [userBId, userAId];

    const existing = await prisma.conversation.findUnique({
      where: { userAId_userBId: { userAId: a, userBId: b } },
    });
    if (existing) return toConversation(existing);

    const created = await prisma.conversation.create({ data: { userAId: a, userBId: b } });
    return toConversation(created);
  }

  static async findById(id: string): Promise<Conversation | null> {
    const c = await prisma.conversation.findUnique({ where: { id } });
    return c ? toConversation(c) : null;
  }

  static async listForUser(userId: string): Promise<Conversation[]> {
    const rows = await prisma.conversation.findMany({
      where: {
        OR: [
          { userAId: userId, deletedByA: false },
          { userBId: userId, deletedByB: false },
        ],
      },
      orderBy: { lastMessageAt: { sort: 'desc', nulls: 'last' } },
    });
    return rows.map(toConversation);
  }

  static async softDelete(id: string, userId: string): Promise<void> {
    const conv = await prisma.conversation.findUnique({ where: { id } });
    if (!conv) return;
    await prisma.conversation.update({
      where: { id },
      data: {
        ...(conv.userAId === userId && { deletedByA: true }),
        ...(conv.userBId === userId && { deletedByB: true }),
      },
    });
  }

  // Undoes softDelete for this user's side (e.g. when a block that hid the
  // conversation is undone via unblock)
  static async restore(id: string, userId: string): Promise<void> {
    const conv = await prisma.conversation.findUnique({ where: { id } });
    if (!conv) return;
    await prisma.conversation.update({
      where: { id },
      data: {
        ...(conv.userAId === userId && { deletedByA: false }),
        ...(conv.userBId === userId && { deletedByB: false }),
      },
    });
  }

  // ── Messages ───────────────────────────────────────────────────────────────

  static async createMessage(
    conversationId: string,
    senderId: string,
    content: string,
    type: MessageType = 'text',
    mediaUrl?: string,
  ): Promise<Message> {
    const [msg] = await prisma.$transaction([
      prisma.message.create({
        data: { conversationId, senderId, content, type, ...(mediaUrl && { mediaUrl }) },
      }),
      // Update lastMessage snapshot and un-delete for both sides
      prisma.conversation.update({
        where: { id: conversationId },
        data: {
          lastMessage:   content,
          lastMessageAt: new Date(),
          deletedByA:    false,
          deletedByB:    false,
        },
      }),
    ]);
    return toMessage(msg);
  }

  static async listMessages(
    conversationId: string,
    limit = 30,
    cursor?: string,
  ): Promise<Message[]> {
    const rows = await prisma.message.findMany({
      where: { conversationId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: limit,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    return rows.map(toMessage).reverse();
  }

  static async markRead(conversationId: string, recipientId: string): Promise<string> {
    const now = new Date();
    await prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: recipientId },
        readAt:   null,
        deletedAt: null,
      },
      data: { readAt: now },
    });
    return now.toISOString();
  }

  static async deleteMessage(messageId: string, senderId: string): Promise<boolean> {
    const msg = await prisma.message.findUnique({ where: { id: messageId } });
    if (!msg || msg.senderId !== senderId || msg.deletedAt) return false;
    await prisma.message.update({
      where: { id: messageId },
      data: { deletedBySender: true, deletedAt: new Date() },
    });
    return true;
  }

  static async unreadCount(conversationId: string, userId: string): Promise<number> {
    return prisma.message.count({
      where: {
        conversationId,
        senderId:  { not: userId },
        readAt:    null,
        deletedAt: null,
      },
    });
  }

  // Bulk version of unreadCount for an inbox listing — one grouped query instead of
  // one COUNT per conversation.
  static async unreadCountsFor(conversationIds: string[], userId: string): Promise<Record<string, number>> {
    if (conversationIds.length === 0) return {};
    const rows = await prisma.message.groupBy({
      by: ['conversationId'],
      where: {
        conversationId: { in: conversationIds },
        senderId:  { not: userId },
        readAt:    null,
        deletedAt: null,
      },
      _count: { _all: true },
    });
    return Object.fromEntries(rows.map((r) => [r.conversationId, r._count._all]));
  }

  static isMember(conv: Conversation, userId: string): boolean {
    return conv.userAId === userId || conv.userBId === userId;
  }

  static otherUserId(conv: Conversation, userId: string): string {
    return conv.userAId === userId ? conv.userBId : conv.userAId;
  }
}
