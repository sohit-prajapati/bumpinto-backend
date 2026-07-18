import OTPStore from '../models/OTP';
import logger from '../config/logger';
import * as emailService from './emailService';

const NS_REG   = 'reg';
const NS_RESET = 'reset';

const isEmail = (s: string) => s.includes('@');

// identifier is a phone number OR email address.
// If it is an email the OTP is sent there directly.
// If it is a phone, pass deliverToEmail to also email it.
export const sendRegistrationOTP = async (
  identifier: string,
  deliverToEmail?: string | null,
): Promise<string> => {
  const code = await OTPStore.save(NS_REG, identifier);
  logger.info(`[OTP] REG code for ${identifier}: ${code}`);

  const emailTarget = isEmail(identifier) ? identifier : (deliverToEmail ?? null);
  if (emailTarget) await emailService.sendRegistrationOTP(emailTarget, code);

  return code;
};

export const sendResetOTP = async (
  phone: string,
  email?: string | null,
  firstName?: string,
): Promise<string> => {
  const code = await OTPStore.save(NS_RESET, phone);
  logger.info(`[OTP] RESET code for ${phone}: ${code}`);

  if (email) await emailService.sendPasswordResetOTP(email, firstName ?? 'there', code);

  return code;
};

export const verifyRegistrationOTP = (identifier: string, code: string) =>
  OTPStore.verify(NS_REG, identifier, code);

export const verifyResetOTP = (phone: string, code: string) =>
  OTPStore.verify(NS_RESET, phone, code);
