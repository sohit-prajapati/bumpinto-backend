import MatchStore from '../models/Match';
import PhotoRevealStore from '../models/PhotoReveal';
import { SafeUser, WithPhotoGate } from '../types';

// Real per-viewer check — looks up whether an active match exists between the
// viewer and this profile, and if so whether the profile owner has revealed
// their photo specifically to the viewer. Use where a match is genuinely
// possible (matches list, profile-detail view).
export const gateProfile = async <T extends SafeUser>(profile: T, viewerId: string): Promise<WithPhotoGate<T>> => {
  if (viewerId === profile.id) return { ...profile, photosHidden: false };

  const match = await MatchStore.findBetween(viewerId, profile.id);
  const revealed = match?.active ? await PhotoRevealStore.hasRevealed(match.id, profile.id) : false;

  return revealed ? { ...profile, photosHidden: false } : { ...profile, photos: [], photosHidden: true };
};

// Skips the DB round-trip for contexts where a match is impossible by
// construction — discovery/daily-picks/likes-received/crossed-paths candidates
// are always pre-match, and a just-matched SwipeResult.user has 0 messages
// (below the reveal threshold), so there's nothing to look up.
export const alwaysHidden = <T extends SafeUser>(profile: T): WithPhotoGate<T> =>
  ({ ...profile, photos: [], photosHidden: true });
