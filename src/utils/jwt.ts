import jwt from 'jsonwebtoken';
import { JWT_SECRET, JWT_EXPIRES_IN, JWT_TEMP_EXPIRES_IN } from '../config/env';
import { AuthTokenPayload, TempTokenPayload } from '../types';

type JwtResult<T> =
  | { valid: true; payload: T }
  | { valid: false; error: string };

export const sign = (payload: AuthTokenPayload): string =>
  jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions);

export const signTemp = (
  identifier: string,
  identifierType: 'phone' | 'email' = 'phone',
): string => {
  const purpose = identifierType === 'phone' ? 'phone_verified' : 'email_verified';
  return jwt.sign({ identifier, identifierType, purpose }, JWT_SECRET, {
    expiresIn: JWT_TEMP_EXPIRES_IN,
  } as jwt.SignOptions);
};

export const verify = <T = AuthTokenPayload>(token: string): JwtResult<T> => {
  try {
    return { valid: true, payload: jwt.verify(token, JWT_SECRET) as T };
  } catch (err) {
    return { valid: false, error: (err as Error).message };
  }
};

export const verifyTemp = (token: string): JwtResult<TempTokenPayload> =>
  verify<TempTokenPayload>(token);
