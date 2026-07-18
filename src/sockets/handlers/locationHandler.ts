import { Server, Socket } from 'socket.io';
import { locationStore, NearbyUser } from '../locationStore';
import { haversineMeters } from '../../utils/distance';
import prisma from '../../config/database';
import UserStore from '../../models/User';
import logger from '../../config/logger';
import { NEARBY_RADIUS_M, CROSSING_COOLDOWN_MS, LOCATION_PERSIST_MS } from '../../config/constants';
import { SocketData } from '../../types';

// "userA_id:userB_id" (always lower-id first) → timestamp of last notification
const recentCrossings = new Map<string, number>();

// userId → pending debounce timer for persisting coordinates to DB
const persistTimers = new Map<string, NodeJS.Timeout>();

// Sort ids so the key is the same regardless of who triggers it
const crossingKey = (a: string, b: string): string => (a < b ? `${a}:${b}` : `${b}:${a}`);

const notifiedRecently = (key: string): boolean => {
  const ts = recentCrossings.get(key);
  return ts !== undefined && Date.now() - ts < CROSSING_COOLDOWN_MS;
};

// Prune stale debounce entries every 10 min so the Map doesn't grow forever
setInterval(() => {
  const cutoff = Date.now() - CROSSING_COOLDOWN_MS;
  for (const [key, ts] of recentCrossings) {
    if (ts < cutoff) recentCrossings.delete(key);
  }
}, 10 * 60 * 1000);

export const locationHandler = (io: Server, socket: Socket): void => {
  const { userId, firstName, age, city, privacy: connectPrivacy, location: savedLocation } =
    socket.data as SocketData;

  // Restore last known position from DB so the user is locatable immediately
  if (savedLocation?.coordinates) {
    const { lat, lng } = savedLocation.coordinates;
    locationStore.set(userId, {
      userId, socketId: socket.id,
      lat, lng, firstName, age, city, privacy: connectPrivacy,
      updatedAt: Date.now(),
    });
    logger.info(`location restored  ${firstName} (${userId})  ${lat},${lng}`);
  }

  socket.on('location:update', async (payload: unknown) => {
    const { lat, lng } = payload as { lat: unknown; lng: unknown };

    if (typeof lat !== 'number' || typeof lng !== 'number') return;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;

    // Re-read privacy from the DB every update — REST toggles (/me/privacy) never touch
    // this socket's connection-time snapshot, so relying on it would leave a user who
    // just went invisible still visible to everyone until they reconnect.
    const privacy = (await UserStore.getPrivacy(userId)) ?? connectPrivacy;

    // Keep this user's entry current (with fresh privacy so other users' nearby loops
    // read the up-to-date flags too)
    locationStore.set(userId, {
      userId, socketId: socket.id,
      lat, lng, firstName, age, city, privacy,
      updatedAt: Date.now(),
    });

    // Persist coordinates to users.location at most once every LOCATION_PERSIST_MS
    const existing = persistTimers.get(userId);
    if (existing) clearTimeout(existing);
    persistTimers.set(userId, setTimeout(() => {
      persistTimers.delete(userId);
      prisma.user.update({
        where: { id: userId },
        data: { location: { city, coordinates: { lat, lng } } },
      }).catch((err: Error) => logger.warn(`location DB write failed: ${err.message}`));
    }, LOCATION_PERSIST_MS));

    // Invisible / paused users are present in the store (so others' loops skip them) but
    // don't receive discovery or appear in nearby lists. Emit an empty list so the user's
    // own radar clears the moment they go invisible.
    if (privacy.invisibleMode || privacy.pauseDiscovery) {
      socket.emit('nearby:users', { users: [], count: 0, updatedAt: new Date().toISOString() });
      return;
    }

    const nearbyUsers: NearbyUser[] = [];
    const crossedAt = new Date().toISOString();

    for (const [otherId, other] of locationStore) {
      if (otherId === userId) continue;

      // Don't surface users who opted out of discovery
      if (other.privacy.invisibleMode || other.privacy.pauseDiscovery) continue;

      const distanceM = haversineMeters(lat, lng, other.lat, other.lng);
      if (distanceM > NEARBY_RADIUS_M) continue;

      const metres = Math.round(distanceM);
      // No photos on live proximity payloads — the gated photo-reveal feature
      // (photoGateService) decides per-viewer whether photos are visible, and
      // these fan-out pushes can't do that check per pair. The profile-detail
      // view still shows photos where a reveal exists.
      nearbyUsers.push({
        id: otherId, firstName: other.firstName,
        age: other.age, city: other.city,
        distance: metres,
      });

      // ── Crossed-paths notification (debounced per pair) ──────────────────
      if (privacy.disableCrossedPaths || other.privacy.disableCrossedPaths) continue;

      const key = crossingKey(userId, otherId);
      if (notifiedRecently(key)) continue;

      recentCrossings.set(key, Date.now());

      // Notify each side with the other's public profile snapshot (no photos —
      // same photo-gate reasoning as the nearby list above)
      socket.emit('paths:crossed', {
        user: { id: otherId, firstName: other.firstName, age: other.age, city: other.city },
        distance: metres,
        crossedAt,
      });

      io.to(other.socketId).emit('paths:crossed', {
        user: { id: userId, firstName, age, city },
        distance: metres,
        crossedAt,
      });

      logger.info(`paths:crossed  ${firstName} ↔ ${other.firstName}  ${metres}m`);

      // Persist both directions — fire-and-forget, don't block the event loop
      prisma.crossedPath.createMany({
        data: [
          { userId,   crossedId: otherId, distance: metres, lat,       lng },
          { userId: otherId, crossedId: userId, distance: metres, lat: other.lat, lng: other.lng },
        ],
      }).catch((err: Error) => logger.warn(`crossed_path DB write failed: ${err.message}`));
    }

    // Send the full nearby-user list every time location updates
    socket.emit('nearby:users', {
      users:     nearbyUsers,
      count:     nearbyUsers.length,
      updatedAt: crossedAt,
    });
  });

  socket.on('disconnect', () => {
    // Cancel pending debounce timer
    const timer = persistTimers.get(userId);
    if (timer) {
      clearTimeout(timer);
      persistTimers.delete(userId);
    }

    // Flush last known position to DB immediately on disconnect
    const entry = locationStore.get(userId);
    if (entry) {
      prisma.user.update({
        where: { id: userId },
        data: { location: { city: entry.city, coordinates: { lat: entry.lat, lng: entry.lng } } },
      }).catch((err: Error) => logger.warn(`location flush on disconnect failed: ${err.message}`));
    }

    locationStore.delete(userId);
  });
};
