import prisma from '../config/database';
import { OTP_TTL_MS, OTP_MAX_ATTEMPTS } from '../config/constants';

type VerifyResult = { valid: true } | { valid: false; reason: string };

const generate = (): string => String(Math.floor(100000 + Math.random() * 900000));

export default class OTPStore {
  static async save(namespace: string, identifier: string): Promise<string> {
    const code = generate();
    const key  = `${namespace}:${identifier}`;

    await prisma.otp.upsert({
      where:  { key },
      create: { key, code, expiresAt: new Date(Date.now() + OTP_TTL_MS), attempts: 0 },
      update: { code, expiresAt: new Date(Date.now() + OTP_TTL_MS), attempts: 0 },
    });

    return code;
  }

  static async verify(namespace: string, identifier: string, code: string): Promise<VerifyResult> {
    const key    = `${namespace}:${identifier}`;
    const record = await prisma.otp.findUnique({ where: { key } });

    if (!record)
      return { valid: false, reason: 'OTP not found or already used' };

    if (new Date() > record.expiresAt) {
      await prisma.otp.delete({ where: { key } });
      return { valid: false, reason: 'OTP has expired' };
    }

    const attempts = record.attempts + 1;

    if (attempts > OTP_MAX_ATTEMPTS) {
      await prisma.otp.delete({ where: { key } });
      return { valid: false, reason: 'Too many failed attempts' };
    }

    if (record.code !== code) {
      await prisma.otp.update({ where: { key }, data: { attempts } });
      return { valid: false, reason: 'Invalid OTP' };
    }

    await prisma.otp.delete({ where: { key } });
    return { valid: true };
  }
}
