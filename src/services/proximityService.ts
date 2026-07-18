import CrossedPathStore from '../models/CrossedPath';
import UserStore from '../models/User';
import BlockStore from '../models/Block';
import { gateProfile } from './photoGateService';
import { CROSSED_PATH_DISTANCE_BUCKET_M } from '../config/constants';
import { CrossedPathEntry } from '../types';

// Round to the nearest bucket so exact distance never leaks
const fuzz = (metres: number): number =>
  Math.round(metres / CROSSED_PATH_DISTANCE_BUCKET_M) * CROSSED_PATH_DISTANCE_BUCKET_M;

export const getCrossedPaths = async (userId: string, limit: number): Promise<CrossedPathEntry[]> => {
  const rows    = await CrossedPathStore.listRecentForUser(userId, limit * 2); // extra headroom before block filtering
  const blocked = new Set(await BlockStore.relatedIds(userId));

  const visible = rows.filter((r) => !blocked.has(r.crossedId)).slice(0, limit);
  const users   = await UserStore.findManyByIds(visible.map((r) => r.crossedId));
  const byId    = new Map(users.map((u) => [u.id, u]));

  // Unlike Discovery/Likes, crossed paths aren't restricted to pre-match users —
  // you can physically cross paths with someone you've already matched (and
  // possibly revealed to), so this needs the real per-viewer gate, not alwaysHidden.
  const entries = await Promise.all(visible.map(async (r) => {
    const user = byId.get(r.crossedId);
    if (!user) return null;
    return {
      user:      await gateProfile(UserStore.sanitize(user), userId),
      distance:  fuzz(r.distance),
      crossedAt: r.crossedAt.toISOString(),
    };
  }));

  return entries.filter((x): x is CrossedPathEntry => x !== null);
};
