import { PrismaClient } from '@prisma/client';
import { NODE_ENV } from './env';

// Prevent multiple PrismaClient instances during hot-reload in dev
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['error'],
  });

if (NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export default prisma;
