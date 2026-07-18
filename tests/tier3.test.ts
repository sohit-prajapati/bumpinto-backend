/**
 * Integration test for Tier 3 — Subscriptions (stub billing), Boost/Spotlight,
 * push notifications (stub), Who-viewed-me, and Daily curated picks.
 * Runs against the real database, seeds throwaway users, asserts every flow,
 * then cleans up after itself.
 *
 *   npm run test:tier3
 */
import prisma from '../src/config/database';
import * as matchService from '../src/services/matchService';
import * as safetyService from '../src/services/safetyService';
import * as billingService from '../src/services/billingService';
import * as boostService from '../src/services/boostService';
import * as notificationService from '../src/services/notificationService';
import * as profileViewService from '../src/services/profileViewService';
import { AppError, Lifestyle } from '../src/types';

// ── Assertion harness ────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;
const ok   = (n: string) => { passed++; console.log(`  ✓ ${n}`); };
const fail = (n: string, d: string) => { failed++; console.log(`  ✗ ${n}\n      → ${d}`); };
const check = (n: string, cond: boolean, d = 'assertion failed') => (cond ? ok(n) : fail(n, d));

async function expectThrows(name: string, fn: () => Promise<unknown>, status?: number) {
  try {
    await fn();
    fail(name, 'expected an error but none was thrown');
  } catch (e) {
    const err = e as AppError;
    if (status && err.statusCode !== status) fail(name, `threw ${err.statusCode} (${err.message}), expected ${status}`);
    else ok(name);
  }
}

// ── User factory ─────────────────────────────────────────────────────────────
const createdIds: string[] = [];
let seq = 0;

interface SeedOpts {
  interests?: string[];
  personality?: string[];
  lifestyle?: Lifestyle;
}

async function seedUser(firstName: string, opts: SeedOpts = {}): Promise<string> {
  seq += 1;
  const unique = `${Date.now()}${seq}`.slice(-10);
  const user = await prisma.user.create({
    data: {
      phone:            `+1558${unique}`,
      password:         'hashed_test_password',
      firstName,
      dateOfBirth:      new Date('1995-01-01'),
      age:              30,
      gender:           'Male',
      interestedIn:     'Everyone',
      city:             'Yangon',
      bio:              'Integration-test user — safe to delete. Long enough bio string.',
      zodiacSign:       'Capricorn',
      interests:        opts.interests ?? ['Music', 'Movies', 'Coding', 'Travel', 'Coffee'],
      relationshipGoal: 'Casual Dating',
      languagesSpoken:  ['English'],
      personality:      opts.personality ?? ['Calm'],
      lifestyle:        (opts.lifestyle ?? {}) as object,
      verification:     { phoneVerified: true, emailVerified: false, photoVerified: false, identityVerified: false },
      location:         { city: 'Yangon', coordinates: { lat: 16.8, lng: 96.1 } },
      privacy: {
        hideAge: false, hideDistance: false, hideOnlineStatus: false, hideLastSeen: false,
        pauseDiscovery: false, disableCrossedPaths: false, invisibleMode: false,
      },
      isActive: true,
    },
  });
  createdIds.push(user.id);
  return user.id;
}

async function cleanup() {
  await prisma.device.deleteMany({ where: { userId: { in: createdIds } } });
  await prisma.profileView.deleteMany({ where: { OR: [{ viewerId: { in: createdIds } }, { viewedId: { in: createdIds } }] } });
  await prisma.swipe.deleteMany({ where: { OR: [{ swiperId: { in: createdIds } }, { targetId: { in: createdIds } }] } });
  await prisma.match.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await prisma.block.deleteMany({ where: { OR: [{ blockerId: { in: createdIds } }, { blockedId: { in: createdIds } }] } });
  await prisma.conversation.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await prisma.user.deleteMany({ where: { id: { in: createdIds } } });
}

// ── Test run ─────────────────────────────────────────────────────────────────
async function run() {
  console.log('\n🚀 Tier 3 — Billing / Boost / Push / Who-viewed-me / Daily Picks integration test\n');

  // ── Billing (stub subscriptions) ─────────────────────────────────────────
  console.log('Billing');
  const A = await seedUser('Alice');
  const freeStatus = await billingService.getStatus(A);
  check('new user starts on free tier', freeStatus.tier === 'free' && !freeStatus.isPremium);

  const subStatus = await billingService.subscribe(A, 'premium', 30);
  check('subscribe sets premium tier', subStatus.tier === 'premium' && subStatus.isPremium === true);
  check('premiumUntil is roughly 30 days out', !!subStatus.premiumUntil &&
    new Date(subStatus.premiumUntil).getTime() > Date.now() + 29 * 24 * 60 * 60 * 1000);

  const cancelled = await billingService.cancel(A);
  check('cancel reverts to free', cancelled.tier === 'free' && cancelled.isPremium === false);

  await expectThrows('invalid tier rejected', () => billingService.subscribe(A, 'gold' as never), 400);

  // ── Boost / Spotlight ────────────────────────────────────────────────────
  console.log('\nBoost / Spotlight');
  const B = await seedUser('Bob'); // stays free
  await expectThrows('boost requires premium', () => boostService.activate(B), 403);

  await billingService.subscribe(B, 'premium', 30);
  const boosted = await boostService.activate(B);
  check('boost activation sets boostedUntil', boosted.active === true && !!boosted.boostedUntil);

  // Boosted (older, seeded first) should outrank a newer non-boosted user in discovery,
  // since all seeded users share the same coordinates (distance ties are broken by stable
  // sort, preserving the DB's boost-first ordering).
  const Newer = await seedUser('Newer');
  const Observer = await seedUser('Observer');
  const deck = (await matchService.getDiscovery(Observer, 50, 0)).map((p) => p.id);
  const boostedIdx = deck.indexOf(B);
  const newerIdx   = deck.indexOf(Newer);
  check('boosted user ranks ahead of a newer non-boosted user', boostedIdx !== -1 && newerIdx !== -1 && boostedIdx < newerIdx,
    `boostedIdx=${boostedIdx} newerIdx=${newerIdx}`);

  await prisma.user.update({ where: { id: B }, data: { boostedUntil: new Date(Date.now() - 60_000) } });
  await boostService.sweepExpiredBoosts();
  const swept = await prisma.user.findUnique({ where: { id: B }, select: { boostedUntil: true } });
  check('sweep clears an expired boost', swept?.boostedUntil === null);

  // ── Push notifications (stub) ────────────────────────────────────────────
  console.log('\nPush notifications (stub)');
  const C = await seedUser('Carol');
  const device = await notificationService.registerDevice(C, 'token-abc-123', 'android');
  check('device registered', device.platform === 'android');
  const countAfterRegister = await prisma.device.count({ where: { userId: C } });
  check('exactly one device after registering once', countAfterRegister === 1);

  await notificationService.registerDevice(C, 'token-abc-123', 'android'); // re-register, same token
  const countAfterReRegister = await prisma.device.count({ where: { userId: C } });
  check('re-registering the same token is idempotent', countAfterReRegister === 1);

  await expectThrows('unknown platform rejected', () => notificationService.registerDevice(C, 'tok2', 'blackberry' as never), 400);
  await expectThrows('empty token rejected', () => notificationService.registerDevice(C, '', 'ios'), 400);

  await notificationService.unregisterDevice(C, 'token-abc-123');
  check('device removed after unregister', (await prisma.device.count({ where: { userId: C } })) === 0);

  // notifyMatch / notifyMessage are stubs (log-only) — just assert they don't throw
  const D = await seedUser('Dave');
  await notificationService.notifyMatch(C, D);
  await notificationService.notifyMessage(D, 'Carol', 'hey there!');
  ok('notifyMatch/notifyMessage stubs run without throwing');

  // ── Who-viewed-me ─────────────────────────────────────────────────────────
  console.log('\nWho-viewed-me');
  const E = await seedUser('Eve');
  const F = await seedUser('Frank');

  await expectThrows('viewing a nonexistent profile 404s', () => profileViewService.viewProfile(E, 'no-such-id'), 404);

  await profileViewService.viewProfile(E, F); // Eve views Frank
  await profileViewService.viewProfile(F, F); // Frank viewing himself shouldn't count

  const freeViewers = await profileViewService.listViewers(F);
  check('free tier sees count but not identities', freeViewers.premiumRequired === true && freeViewers.count === 1 && !freeViewers.viewers);

  await billingService.subscribe(F, 'premium', 30);
  const premiumViewers = await profileViewService.listViewers(F);
  check('premium tier sees viewer identities', premiumViewers.premiumRequired === false &&
    !!premiumViewers.viewers?.some((v) => v.user.id === E));

  const G = await seedUser('Grace');
  await safetyService.block(G, E);
  await expectThrows('blocked pair cannot view profile', () => profileViewService.viewProfile(E, G), 403);

  // ── Daily curated picks ───────────────────────────────────────────────────
  // NOTE: interests/personality below deliberately avoid seedUser()'s default
  // fallback values (Music/Movies/Coding/Travel/Coffee, Calm) — otherwise every
  // plain seedUser() call earlier in this file (Bob, Carol, Dave, ...) would
  // tie or outrank HighOverlap and crowd it out of the top-N.
  console.log('\nDaily curated picks');
  const twinLifestyle: Lifestyle = { smoking: 'Never', drinking: 'Socially', workout: 'Daily', diet: 'Vegetarian', sleepSchedule: 'Early Bird' };
  const H = await seedUser('Heidi', {
    interests: ['Yoga', 'Meditation', 'Photography', 'Art', 'Cycling'],
    personality: ['Adventurous', 'Creative'],
    lifestyle: twinLifestyle,
  });
  const HighOverlap = await seedUser('Ivan', {
    interests: ['Yoga', 'Meditation', 'Photography', 'Gaming', 'Cricket'],
    personality: ['Adventurous'],
    lifestyle: twinLifestyle,
  });
  const NoOverlap = await seedUser('Judy', {
    interests: ['Football', 'Reading', 'Gym', 'Pets', 'Dancing'],
    personality: ['Extrovert'],
    lifestyle: { smoking: 'Regularly', drinking: 'Frequently', workout: 'Never', diet: 'Non-Vegetarian', sleepSchedule: 'Night Owl' },
  });

  const picks = await matchService.getDailyPicks(H);
  check('daily picks respects the count cap', picks.length <= 5);
  const highIdx = picks.findIndex((p) => p.id === HighOverlap);
  const noIdx   = picks.findIndex((p) => p.id === NoOverlap);
  check('higher-overlap candidate ranks above the disjoint one', highIdx !== -1 && (noIdx === -1 || highIdx < noIdx),
    `highIdx=${highIdx} noIdx=${noIdx}`);
  check('picks carry a compatibilityScore', picks.every((p) => typeof p.compatibilityScore === 'number'));
}

run()
  .catch((e) => { console.error('\n💥 Unexpected error:', e); failed++; })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
    console.log(`\n──────────────────────────────\n  ${passed} passed, ${failed} failed\n`);
    process.exit(failed ? 1 : 0);
  });
