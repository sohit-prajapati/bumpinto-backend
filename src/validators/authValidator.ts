import {
  GENDERS, INTERESTED_IN, RELATIONSHIP_GOALS,
  SMOKING, DRINKING, WORKOUT, DIET, SLEEP_SCHEDULE,
  MIN_INTERESTS, MAX_INTERESTS, BIO_MIN, BIO_MAX, MIN_AGE, MAX_PROMPTS,
  MIN_PHOTOS, MAX_PHOTOS,
} from '../config/constants';
import { calculateAge } from '../utils/zodiac';
import { Lifestyle, Prompt } from '../types';

type Body = Record<string, unknown>;
type Validator = (body: Body) => string[];

const phone = (val: unknown): boolean => typeof val === 'string' && /^\+?\d{7,15}$/.test(val);
const otp   = (val: unknown): boolean => typeof val === 'string' && /^\d{6}$/.test(val);
const email = (val: unknown): boolean => typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
const isUrl = (val: unknown): boolean => typeof val === 'string' && /^https?:\/\//.test(val);

export const validateSendOTP: Validator = ({ phone: p, email: em }) => {
  const e: string[] = [];
  if (!p && !em)        e.push('"phone" or "email" is required');
  if (p  && !phone(p))  e.push('"phone" must be a valid phone number');
  if (em && !email(em)) e.push('"email" must be a valid email address');
  return e;
};

export const validateVerifyOTP: Validator = ({ phone: p, email: em, otp: o }) => {
  const e: string[] = [];
  if (!p && !em)        e.push('"phone" or "email" is required');
  if (p  && !phone(p))  e.push('"phone" must be a valid phone number');
  if (em && !email(em)) e.push('"email" must be a valid email address');
  if (!o)               e.push('"otp" is required');
  else if (!otp(o))     e.push('"otp" must be a 6-digit number');
  return e;
};

export const validateRegister: Validator = (b) => {
  const e: string[] = [];

  if (!b.tempToken) e.push('"tempToken" is required — verify your phone first');

  if (!b.firstName || typeof b.firstName !== 'string' || !b.firstName.trim())
    e.push('"firstName" is required');

  if (!b.dateOfBirth) {
    e.push('"dateOfBirth" is required');
  } else {
    const d = new Date(b.dateOfBirth as string);
    if (isNaN(d.getTime()))              e.push('"dateOfBirth" must be a valid date (YYYY-MM-DD)');
    else if (calculateAge(d) < MIN_AGE)  e.push(`You must be at least ${MIN_AGE} years old`);
  }

  if (!b.gender)                              e.push('"gender" is required');
  else if (!(GENDERS as readonly string[]).includes(b.gender as string))
    e.push(`"gender" must be one of: ${GENDERS.join(', ')}`);

  if (!b.interestedIn)                        e.push('"interestedIn" is required');
  else if (!(INTERESTED_IN as readonly string[]).includes(b.interestedIn as string))
    e.push(`"interestedIn" must be one of: ${INTERESTED_IN.join(', ')}`);

  if (!b.city || typeof b.city !== 'string' || !b.city.trim()) e.push('"city" is required');

  if (!b.bio || typeof b.bio !== 'string') {
    e.push('"bio" is required');
  } else if (b.bio.trim().length < BIO_MIN || b.bio.trim().length > BIO_MAX) {
    e.push(`"bio" must be between ${BIO_MIN} and ${BIO_MAX} characters`);
  }

  if (!Array.isArray(b.interests)) {
    e.push('"interests" must be a JSON array of strings');
  } else if (b.interests.length < MIN_INTERESTS || b.interests.length > MAX_INTERESTS) {
    e.push(`"interests" must have between ${MIN_INTERESTS} and ${MAX_INTERESTS} items`);
  }

  if (!b.relationshipGoal)
    e.push('"relationshipGoal" is required');
  else if (!(RELATIONSHIP_GOALS as readonly string[]).includes(b.relationshipGoal as string))
    e.push(`"relationshipGoal" must be one of: ${RELATIONSHIP_GOALS.join(', ')}`);

  if (!b.password)                                e.push('"password" is required');
  else if ((b.password as string).length < 8)     e.push('"password" must be at least 8 characters');

  if (b.phone && !phone(b.phone)) e.push('"phone" must be a valid phone number');

  if (b.email && !email(b.email)) e.push('"email" must be a valid email address');

  if (b.lifestyle && typeof b.lifestyle === 'object') {
    const ls = b.lifestyle as Lifestyle;
    if (ls.smoking    && !(SMOKING    as readonly string[]).includes(ls.smoking))
      e.push(`"lifestyle.smoking" must be one of: ${SMOKING.join(', ')}`);
    if (ls.drinking   && !(DRINKING   as readonly string[]).includes(ls.drinking))
      e.push(`"lifestyle.drinking" must be one of: ${DRINKING.join(', ')}`);
    if (ls.workout    && !(WORKOUT    as readonly string[]).includes(ls.workout))
      e.push(`"lifestyle.workout" must be one of: ${WORKOUT.join(', ')}`);
    if (ls.diet       && !(DIET       as readonly string[]).includes(ls.diet))
      e.push(`"lifestyle.diet" must be one of: ${DIET.join(', ')}`);
    if (ls.sleepSchedule && !(SLEEP_SCHEDULE as readonly string[]).includes(ls.sleepSchedule))
      e.push(`"lifestyle.sleepSchedule" must be one of: ${SLEEP_SCHEDULE.join(', ')}`);
  }

  if (b.prompts) {
    if (!Array.isArray(b.prompts)) {
      e.push('"prompts" must be a JSON array');
    } else if ((b.prompts as Prompt[]).length > MAX_PROMPTS) {
      e.push(`"prompts" can have at most ${MAX_PROMPTS} items`);
    } else {
      (b.prompts as Prompt[]).forEach((p, i) => {
        if (!p.question) e.push(`"prompts[${i}].question" is required`);
        if (!p.answer)   e.push(`"prompts[${i}].answer" is required`);
      });
    }
  }

  if (!Array.isArray(b.photos) || b.photos.length < MIN_PHOTOS) {
    e.push(`At least ${MIN_PHOTOS} profile photo is required — upload to Supabase Storage first`);
  } else if (b.photos.length > MAX_PHOTOS) {
    e.push(`"photos" can have at most ${MAX_PHOTOS} items`);
  } else {
    (b.photos as { url?: unknown }[]).forEach((p, i) => {
      if (!isUrl(p?.url)) e.push(`"photos[${i}].url" must be a valid URL`);
    });
  }

  if (b.voiceIntro !== undefined && b.voiceIntro !== null) {
    const v = b.voiceIntro as { url?: unknown };
    if (typeof v !== 'object' || !isUrl(v.url)) e.push('"voiceIntro.url" must be a valid URL');
  }

  return e;
};

export const validateLogin: Validator = ({ identifier, password }) => {
  const e: string[] = [];
  if (!identifier) e.push('"identifier" is required (phone number or email)');
  if (!password)   e.push('"password" is required');
  return e;
};

export const validateForgotPassword: Validator = ({ phone: p }) => {
  const e: string[] = [];
  if (!p)           e.push('"phone" is required');
  else if (!phone(p)) e.push('"phone" must be a valid phone number');
  return e;
};

export const validateResetPassword: Validator = ({ phone: p, otp: o, newPassword, confirmPassword }) => {
  const e: string[] = [];
  if (!p)               e.push('"phone" is required');
  else if (!phone(p))     e.push('"phone" must be a valid phone number');
  if (!o)               e.push('"otp" is required');
  else if (!otp(o))       e.push('"otp" must be a 6-digit number');
  if (!newPassword)     e.push('"newPassword" is required');
  else if ((newPassword as string).length < 8) e.push('"newPassword" must be at least 8 characters');
  if (!confirmPassword) e.push('"confirmPassword" is required');
  else if (newPassword !== confirmPassword) e.push('"confirmPassword" must match "newPassword"');
  return e;
};
