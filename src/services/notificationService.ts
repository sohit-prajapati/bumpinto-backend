import { Expo, type ExpoPushMessage } from 'expo-server-sdk';
import DeviceStore from '../models/Device';
import UserStore from '../models/User';
import logger from '../config/logger';
import { DEVICE_PLATFORMS } from '../config/constants';
import { AppError, Device, DevicePlatform } from '../types';

const expo = new Expo();

export const registerDevice = async (userId: string, token: string, platform: DevicePlatform): Promise<Device> => {
  if (!token?.trim()) throw new AppError('"token" is required', 400);
  if (!(DEVICE_PLATFORMS as readonly string[]).includes(platform))
    throw new AppError(`platform must be one of: ${DEVICE_PLATFORMS.join(', ')}`, 400);
  return DeviceStore.register(userId, token.trim(), platform);
};

export const unregisterDevice = async (userId: string, token: string): Promise<void> => {
  await DeviceStore.unregister(userId, token);
};

// Sends via Expo's push service. Tokens that aren't valid Expo push tokens are
// silently skipped (e.g. a platform that hasn't registered one yet), and tokens
// Expo reports as dead (app uninstalled, etc.) are pruned from the DB so future
// sends don't keep retrying them.
const send = async (userId: string, title: string, body: string, data?: Record<string, unknown>): Promise<void> => {
  const tokens = await DeviceStore.listTokensForUser(userId);
  const messages: ExpoPushMessage[] = tokens
    .filter((token) => {
      const valid = Expo.isExpoPushToken(token);
      if (!valid) logger.warn(`push:skip — not a valid Expo push token for user ${userId}`);
      return valid;
    })
    .map((to) => ({ to, sound: 'default', title, body, data }));

  if (messages.length === 0) return;

  const chunks = expo.chunkPushNotifications(messages);
  for (const chunk of chunks) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      await Promise.all(tickets.map(async (ticket, i) => {
        if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
          await DeviceStore.unregisterByToken(chunk[i].to as string);
        } else if (ticket.status === 'error') {
          logger.warn(`push:ticket-error — ${ticket.message}`);
        }
      }));
    } catch (err) {
      logger.warn(`push:send failed for user ${userId}: ${(err as Error).message}`);
    }
  }
};

export const notifyMatch = async (userAId: string, userBId: string): Promise<void> => {
  const [userA, userB] = await Promise.all([UserStore.findById(userAId), UserStore.findById(userBId)]);
  if (userA) await send(userAId, "It's a match! 🎉", `You and ${userB?.firstName ?? 'someone'} liked each other`);
  if (userB) await send(userBId, "It's a match! 🎉", `You and ${userA?.firstName ?? 'someone'} liked each other`);
};

// Fired on a one-sided like/superlike (before any match) — deliberately never
// names the liker, matching the paywall in the Likes tab that blurs identity
// for free-tier recipients.
export const notifyLike = async (targetId: string, action: 'like' | 'superlike'): Promise<void> => {
  const title = action === 'superlike' ? 'Someone superliked you! ⭐' : 'Someone liked you 💜';
  const body = action === 'superlike'
    ? "You stood out to someone — see who's interested."
    : 'Check out who likes you in the Likes tab.';
  await send(targetId, title, body);
};

export const notifyMessage = async (recipientId: string, senderName: string, preview: string): Promise<void> => {
  await send(recipientId, `New message from ${senderName}`, preview);
};
