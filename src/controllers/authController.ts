import { Request, Response } from 'express';
import * as otpService  from '../services/otpService';
import * as authService from '../services/authService';
import ApiResponse from '../utils/ApiResponse';
import { RegisterBody } from '../types';
import { NODE_ENV } from '../config/env';

export const sendOTP = async (req: Request, res: Response): Promise<void> => {
  const { phone, email } = req.body as { phone?: string; email?: string };

  // Use email as primary identifier when no phone provided
  const identifier = phone ?? email!;
  const code = await otpService.sendRegistrationOTP(identifier, phone ? email : null);

  const dest = phone && email ? `${phone} and ${email}` : identifier;
  ApiResponse.success(res, NODE_ENV !== 'production' ? { otp: code } : undefined, `OTP sent to ${dest}`);
};

export const verifyOTP = async (req: Request, res: Response): Promise<void> => {
  const { phone, email, otp } = req.body as { phone?: string; email?: string; otp: string };

  const identifier     = phone ?? email!;
  const identifierType = phone ? 'phone' : 'email';

  const result = await otpService.verifyRegistrationOTP(identifier, otp);
  if (!result.valid) { ApiResponse.badRequest(res, result.reason); return; }

  const tempToken = identifierType === 'phone'
    ? authService.issuePhoneToken(identifier)
    : authService.issueEmailToken(identifier);

  const message = identifierType === 'phone' ? 'Phone verified successfully' : 'Email verified successfully';
  ApiResponse.success(res, { tempToken }, message);
};

export const register = async (req: Request, res: Response): Promise<void> => {
  const { user, token } = await authService.register(
    (req.body as RegisterBody).tempToken,
    req.body as RegisterBody,
  );
  ApiResponse.created(res, { user, token }, 'Account created successfully');
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { identifier, password } = req.body as { identifier: string; password: string };
  const { user, token } = await authService.login(identifier, password);
  ApiResponse.success(res, { user, token }, 'Login successful');
};

export const adminLogin = async (req: Request, res: Response): Promise<void> => {
  const { identifier, password } = req.body as { identifier: string; password: string };
  const { user, token } = await authService.login(identifier, password);
  if (!user.email || !authService.isAdminAccount(user.email)) {
    ApiResponse.error(res, 'Admin access required', 403);
    return;
  }
  ApiResponse.success(res, { user, token }, 'Admin login successful');
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  const { phone } = req.body as { phone: string };
  const user = await authService.assertPhoneExists(phone);
  const code = await otpService.sendResetOTP(phone, user.email, user.firstName);
  const message = user.email
    ? `Password reset OTP sent to ${phone} and ${user.email}`
    : `Password reset OTP sent to ${phone}`;
  ApiResponse.success(res, NODE_ENV !== 'production' ? { otp: code } : undefined, message);
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const { phone, otp, newPassword } = req.body as { phone: string; otp: string; newPassword: string };
  const result = await otpService.verifyResetOTP(phone, otp);

  if (!result.valid) { ApiResponse.badRequest(res, result.reason); return; }

  await authService.resetPassword(phone, newPassword);
  ApiResponse.success(res, null, 'Password reset successfully');
};
