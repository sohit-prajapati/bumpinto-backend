import prisma from '../config/database';
import { TrustedContact } from '../types';

type PrismaTrustedContact = Awaited<ReturnType<typeof prisma.trustedContact.findUniqueOrThrow>>;

const toTrustedContact = (c: PrismaTrustedContact): TrustedContact => ({
  id:           c.id,
  userId:       c.userId,
  name:         c.name,
  phone:        c.phone ?? null,
  email:        c.email ?? null,
  relationship: c.relationship ?? null,
  createdAt:    c.createdAt.toISOString(),
});

export default class TrustedContactStore {
  static async create(data: {
    userId: string; name: string; phone?: string; email?: string; relationship?: string;
  }): Promise<TrustedContact> {
    const row = await prisma.trustedContact.create({ data });
    return toTrustedContact(row);
  }

  static async listForUser(userId: string): Promise<TrustedContact[]> {
    const rows = await prisma.trustedContact.findMany({
      where:   { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toTrustedContact);
  }

  static async countForUser(userId: string): Promise<number> {
    return prisma.trustedContact.count({ where: { userId } });
  }

  static async findById(id: string): Promise<TrustedContact | null> {
    const row = await prisma.trustedContact.findUnique({ where: { id } });
    return row ? toTrustedContact(row) : null;
  }

  static async findManyByIds(ids: string[]): Promise<TrustedContact[]> {
    if (ids.length === 0) return [];
    const rows = await prisma.trustedContact.findMany({ where: { id: { in: ids } } });
    return rows.map(toTrustedContact);
  }

  // Returns true if deleted (row existed and belonged to userId)
  static async delete(id: string, userId: string): Promise<boolean> {
    const result = await prisma.trustedContact.deleteMany({ where: { id, userId } });
    return result.count > 0;
  }
}
