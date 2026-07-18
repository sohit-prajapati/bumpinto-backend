// In-memory online-connection tracker. Counts connections per user (not just
// a boolean) so a second browser tab/device doesn't flip someone offline the
// moment one of their sockets disconnects.
const connectionCounts = new Map<string, number>();

/** Returns true if this is the user's first active connection (they just came online). */
export const markOnline = (userId: string): boolean => {
  const prev = connectionCounts.get(userId) ?? 0;
  connectionCounts.set(userId, prev + 1);
  return prev === 0;
};

/** Returns true if the user has no more active connections (they just went offline). */
export const markOffline = (userId: string): boolean => {
  const prev = connectionCounts.get(userId) ?? 0;
  const next = Math.max(prev - 1, 0);
  if (next === 0) connectionCounts.delete(userId);
  else connectionCounts.set(userId, next);
  return next === 0;
};

export const isOnline = (userId: string): boolean => connectionCounts.has(userId);

export const filterOnline = (userIds: string[]): string[] => userIds.filter((id) => connectionCounts.has(id));
