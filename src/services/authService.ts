import bcrypt from 'bcryptjs';
import UserStore from '../models/User';
import { isAdminEmail } from '../config/env';
import { sign, signTemp, verifyTemp } from '../utils/jwt';
import { calculateAge, getZodiac } from '../utils/zodiac';
import { AppError, RegisterBody, SafeUser, User } from '../types';
import { sendWelcomeEmail } from './emailService';
import { generatePersonaOnSignup } from './personaService';

export const isAdminAccount = (email?: string | null): boolean => isAdminEmail(email);

const SALT_ROUNDS = 12;

export const issuePhoneToken = (phone: string): string => signTemp(phone, 'phone');
export const issueEmailToken = (email: string): string => signTemp(email, 'email');

export const register = async (
  tempToken: string,
  body: RegisterBody,
): Promise<{ user: SafeUser; token: string }> => {
  const result = verifyTemp(tempToken);
  if (!result.valid || !['phone_verified', 'email_verified'].includes(result.payload.purpose))
    throw new AppError('Invalid or expired verification token', 401);

  const { identifier, identifierType } = result.payload;

  // Resolve phone and email from token + body
  const phone = identifierType === 'phone' ? identifier : (body.phone as string | undefined);
  const email = identifierType === 'email' ? identifier : (body.email ?? null);

  if (!phone) throw new AppError('"phone" is required when registering with an email OTP', 400);

  if (await UserStore.findByPhone(phone))
    throw new AppError('An account with this phone number already exists', 409);

  if (email && await UserStore.findByEmail(email))
    throw new AppError('An account with this email already exists', 409);

  const password = await bcrypt.hash(body.password, SALT_ROUNDS);
  const dob      = new Date(body.dateOfBirth);

  const photos = body.photos.map((p, i) => ({
    url:     p.url,
    caption: p.caption ?? '',
    order:   p.order ?? i,
  }));

  const user = await UserStore.create({
    phone,
    email,
    password,
    photos,
    firstName:          body.firstName.trim(),
    dateOfBirth:        dob.toISOString(),
    age:                calculateAge(dob),
    gender:             body.gender,
    interestedIn:       body.interestedIn,
    city:               body.city.trim(),
    bio:                body.bio.trim(),
    occupation:         body.occupation  ?? null,
    company:            body.company     ?? null,
    education:          body.education   ?? null,
    height:             body.height ? Number(body.height) : null,
    languagesSpoken:    body.languagesSpoken ?? [],
    religion:           body.religion    ?? null,
    relationshipStatus: body.relationshipStatus ?? null,
    zodiacSign:         body.zodiacSign  ?? getZodiac(dob),
    interests:          body.interests,
    relationshipGoal:   body.relationshipGoal,
    lifestyle:          body.lifestyle   ?? {},
    personality:        body.personality ?? [],
    favoriteThings:     body.favoriteThings ?? {},
    prompts:            body.prompts     ?? [],
    verification: {
      phoneVerified: true, emailVerified: false,
      photoVerified: false, identityVerified: false,
    },
    location:           body.location    ?? { city: body.city.trim() },
    socialLinks:        body.socialLinks ?? {},
    voiceIntro:         body.voiceIntro ? { url: body.voiceIntro.url } : null,
    datePreferences:    body.datePreferences ?? {},
    privacy: {
      hideAge: false, hideDistance: false, hideOnlineStatus: false,
      hideLastSeen: false, pauseDiscovery: false, disableCrossedPaths: false,
      invisibleMode: false,
      ...body.privacy,
    },
    isActive: true,
    lastSeen: new Date().toISOString(),
    subscriptionTier: 'free',
    premiumUntil: null,
    boostedUntil: null,
  });

  if (user.email) {
    sendWelcomeEmail(user.email, user.firstName).catch(() => {});
  }

  generatePersonaOnSignup(user);

  return { user: UserStore.sanitize(user), token: sign({ id: user.id }) };
};

export const login = async (
  identifier: string,
  password: string,
): Promise<{ user: SafeUser; token: string }> => {
  const isPhone = /^\+?\d{7,15}$/.test(identifier);
  const user    = isPhone
    ? await UserStore.findByPhone(identifier)
    : await UserStore.findByEmail(identifier);

  if (!user || !(await bcrypt.compare(password, user.password)))
    throw new AppError('Invalid credentials', 401);

  await UserStore.update(user.id, { lastSeen: new Date().toISOString() });
  return { user: UserStore.sanitize(user), token: sign({ id: user.id }) };
};

// Returns the full user so callers can access email + firstName for OTP delivery
export const assertPhoneExists = async (phone: string): Promise<User> => {
  const user = await UserStore.findByPhone(phone);
  if (!user) throw new AppError('No account found with this phone number', 404);
  return user;
};

export const resetPassword = async (phone: string, newPassword: string): Promise<void> => {
  const user = await UserStore.findByPhone(phone);
  if (!user) throw new AppError('No account found with this phone number', 404);
  await UserStore.update(user.id, { password: await bcrypt.hash(newPassword, SALT_ROUNDS) });
};
