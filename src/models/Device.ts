import prisma from '../config/database';
import { Device, DevicePlatform } from '../types';

type PrismaDevice = Awaited<ReturnType<typeof prisma.device.findUniqueOrThrow>>;

const toDevice = (d: PrismaDevice): Device => ({
  id:        d.id,
  userId:    d.userId,
  token:     d.token,
  platform:  d.platform as DevicePlatform,
  createdAt: d.createdAt.toISOString(),
});

export default class DeviceStore {
  static async register(userId: string, token: string, platform: DevicePlatform): Promise<Device> {
    const row = await prisma.device.upsert({
      where:  { userId_token: { userId, token } },
      create: { userId, token, platform },
      update: { platform },
    });
    return toDevice(row);
  }

  static async unregister(userId: string, token: string): Promise<boolean> {
    const result = await prisma.device.deleteMany({ where: { userId, token } });
    return result.count > 0;
  }

  static async listTokensForUser(userId: string): Promise<string[]> {
    const rows = await prisma.device.findMany({ where: { userId }, select: { token: true } });
    return rows.map((r) => r.token);
  }

  // Drops a token regardless of owner — used to prune tokens Expo reports as
  // dead (uninstalled app, etc.) after a push send attempt.
  static async unregisterByToken(token: string): Promise<void> {
    await prisma.device.deleteMany({ where: { token } });
  }
}
