import UserStore from '../models/User';
import BlockStore from '../models/Block';
import { COMPATIBILITY_WEIGHTS } from '../config/constants';
import { User, CompatibilityResult, AppError } from '../types';

// Intersection size / union size, 0 when both sides are empty
const jaccard = (a: string[], b: string[]): number => {
  const setA = new Set(a);
  const setB = new Set(b);
  const union = new Set([...setA, ...setB]);
  if (union.size === 0) return 0;
  const shared = [...setA].filter((x) => setB.has(x));
  return shared.length / union.size;
};

const sharedOf = (a: string[], b: string[]): string[] => {
  const setB = new Set(b);
  return a.filter((x) => setB.has(x));
};

// Fraction of comparable lifestyle fields that match exactly
const LIFESTYLE_FIELDS = ['smoking', 'drinking', 'workout', 'diet', 'sleepSchedule'] as const;
const lifestyleAlignment = (a: User['lifestyle'], b: User['lifestyle']): number => {
  const comparable = LIFESTYLE_FIELDS.filter((f) => a[f] !== undefined && b[f] !== undefined);
  if (comparable.length === 0) return 0;
  const matches = comparable.filter((f) => a[f] === b[f]);
  return matches.length / comparable.length;
};

const FAVORITE_FIELDS = ['musicGenre', 'food', 'movieGenre', 'travelDestination', 'weekendActivity'] as const;
const favoriteThingsAlignment = (a: User['favoriteThings'], b: User['favoriteThings']): number => {
  const comparable = FAVORITE_FIELDS.filter((f) => a[f] !== undefined && b[f] !== undefined);
  if (comparable.length === 0) return 0;
  const matches = comparable.filter((f) => a[f] === b[f]);
  return matches.length / comparable.length;
};

export const computeCompatibility = (a: User, b: User): CompatibilityResult => {
  const interestsFrac   = jaccard(a.interests, b.interests);
  const personalityFrac = jaccard(a.personality, b.personality);
  const lifestyleFrac   = lifestyleAlignment(a.lifestyle, b.lifestyle);
  const goalFrac        = a.relationshipGoal === b.relationshipGoal ? 1 : 0;
  const favoritesFrac   = favoriteThingsAlignment(a.favoriteThings, b.favoriteThings);

  const breakdown = {
    interests:        Math.round(interestsFrac   * COMPATIBILITY_WEIGHTS.interests),
    personality:      Math.round(personalityFrac * COMPATIBILITY_WEIGHTS.personality),
    lifestyle:        Math.round(lifestyleFrac   * COMPATIBILITY_WEIGHTS.lifestyle),
    relationshipGoal: Math.round(goalFrac        * COMPATIBILITY_WEIGHTS.relationshipGoal),
    favoriteThings:   Math.round(favoritesFrac   * COMPATIBILITY_WEIGHTS.favoriteThings),
  };

  const score = Object.values(breakdown).reduce((sum, v) => sum + v, 0);

  return {
    score,
    breakdown,
    sharedInterests:   sharedOf(a.interests, b.interests),
    sharedPersonality: sharedOf(a.personality, b.personality),
  };
};

export const getCompatibilityBetween = async (userId: string, targetId: string): Promise<CompatibilityResult> => {
  if (userId === targetId) throw new AppError('Cannot compute compatibility with yourself', 400);

  const [me, target] = await Promise.all([UserStore.findById(userId), UserStore.findById(targetId)]);
  if (!me || !target) throw new AppError('User not found', 404);

  if (await BlockStore.isBlockedEitherWay(userId, targetId))
    throw new AppError('Cannot compute compatibility with this user', 403);

  return computeCompatibility(me, target);
};
