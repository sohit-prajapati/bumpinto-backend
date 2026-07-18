import UserStore from '../models/User';
import { DEFAULT_PREMIUM_DURATION_DAYS, SUBSCRIPTION_TIERS } from '../config/constants';
import { AppError, SubscriptionStatus, SubscriptionTier, User } from '../types';

// Reused by boostService / profileViewService to gate premium-only behavior.
export const isPremium = (user: User): boolean =>
  user.subscriptionTier === 'premium' && (!user.premiumUntil || new Date(user.premiumUntil) > new Date());

const toStatus = (user: User): SubscriptionStatus => ({
  tier:         user.subscriptionTier,
  premiumUntil: user.premiumUntil,
  isPremium:    isPremium(user),
});

// Stub — in place of a real payment processor, the tier is set directly.
// Swapping in Stripe later means replacing this function's body with
// checkout-session creation + a webhook that calls UserStore.update the same way.
export const subscribe = async (
  userId: string,
  tier: SubscriptionTier,
  days: number = DEFAULT_PREMIUM_DURATION_DAYS,
): Promise<SubscriptionStatus> => {
  if (!(SUBSCRIPTION_TIERS as readonly string[]).includes(tier))
    throw new AppError(`tier must be one of: ${SUBSCRIPTION_TIERS.join(', ')}`, 400);

  const premiumUntil = tier === 'premium'
    ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const user = await UserStore.update(userId, { subscriptionTier: tier, premiumUntil });
  if (!user) throw new AppError('User not found', 404);
  return toStatus(user);
};

export const cancel = async (userId: string): Promise<SubscriptionStatus> => {
  const user = await UserStore.update(userId, { subscriptionTier: 'free', premiumUntil: null });
  if (!user) throw new AppError('User not found', 404);
  return toStatus(user);
};

export const getStatus = async (userId: string): Promise<SubscriptionStatus> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  return toStatus(user);
};
