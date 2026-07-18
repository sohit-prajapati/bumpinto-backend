import UserStore from '../models/User';
import { isPremium } from './billingService';
import logger from '../config/logger';
import { BOOST_DURATION_MS, BOOST_SWEEP_MS } from '../config/constants';
import { AppError, BoostStatus } from '../types';

const toStatus = (boostedUntil: string | null): BoostStatus => ({
  active:       !!boostedUntil && new Date(boostedUntil) > new Date(),
  boostedUntil,
});

export const activate = async (userId: string): Promise<BoostStatus> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  if (!isPremium(user)) throw new AppError('Boost is a premium feature — subscribe to activate it', 403);

  const boostedUntil = new Date(Date.now() + BOOST_DURATION_MS).toISOString();
  const updated = await UserStore.update(userId, { boostedUntil });
  if (!updated) throw new AppError('User not found', 404);
  return toStatus(updated.boostedUntil);
};

export const getStatus = async (userId: string): Promise<BoostStatus> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  return toStatus(user.boostedUntil);
};

// Clears boosts past their window so discovery ordering never treats a stale
// boostedUntil as active. Exported for tests; also driven by the watcher below.
export const sweepExpiredBoosts = (): Promise<number> => UserStore.clearExpiredBoosts();

let watcherStarted = false;

// Idempotent — safe to call once from server bootstrap
export const startBoostWatcher = (): void => {
  if (watcherStarted) return;
  watcherStarted = true;
  setInterval(() => {
    sweepExpiredBoosts().catch((err: Error) => logger.warn(`boost sweep failed: ${err.message}`));
  }, BOOST_SWEEP_MS);
};
