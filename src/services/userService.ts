import { promises as fs } from 'fs';
import path from 'path';
import UserStore from '../models/User';
import { AppError, Privacy, SafeUser } from '../types';

const PRIVACY_KEYS: (keyof Privacy)[] = [
  'hideAge', 'hideDistance', 'hideOnlineStatus', 'hideLastSeen',
  'pauseDiscovery', 'disableCrossedPaths', 'invisibleMode',
];

export const getMe = async (userId: string): Promise<SafeUser> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  return UserStore.sanitize(user);
};

export const updatePrivacy = async (
  userId: string,
  patch: Record<string, unknown>,
): Promise<SafeUser> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  // Accept only known boolean privacy flags
  const clean: Partial<Privacy> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (!PRIVACY_KEYS.includes(key as keyof Privacy))
      throw new AppError(`Unknown privacy field: ${key}`, 400);
    if (typeof value !== 'boolean')
      throw new AppError(`"${key}" must be a boolean`, 400);
    clean[key as keyof Privacy] = value;
  }

  const merged  = { ...user.privacy, ...clean };
  const updated = await UserStore.update(userId, { privacy: merged });
  if (!updated) throw new AppError('Failed to update privacy', 500);
  return UserStore.sanitize(updated);
};

export const deleteAccount = async (userId: string): Promise<void> => {
  const user = await UserStore.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  // Best-effort removal of uploaded media — never block deletion on a missing file
  const files = [
    ...user.photos.map((p) => p.url),
    ...(user.voiceIntro ? [user.voiceIntro.url] : []),
  ];
  await Promise.all(
    files.map((url) =>
      fs.unlink(path.join(process.cwd(), url.replace(/^\//, ''))).catch(() => {}),
    ),
  );

  await UserStore.deleteWithAllData(userId);
};
