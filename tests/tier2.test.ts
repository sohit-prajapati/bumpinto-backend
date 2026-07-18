/**
 * Integration test for Tier 2 — Compatibility, Crossed-paths, Trusted Contacts,
 * Safe-Date toolkit, and template-based Icebreakers.
 * Runs against the real database, seeds throwaway users, asserts every flow,
 * then cleans up after itself.
 *
 *   npm run test:tier2
 */
import prisma from '../src/config/database';
import * as matchService from '../src/services/matchService';
import * as safetyService from '../src/services/safetyService';
import { getCompatibilityBetween } from '../src/services/compatibilityService';
import * as proximityService from '../src/services/proximityService';
import * as trustedContactService from '../src/services/trustedContactService';
import * as safeDateService from '../src/services/safeDateService';
import { generateIcebreaker } from '../src/services/icebreakerService';
import { AppError, Lifestyle, Prompt } from '../src/types';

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
  prompts?: Prompt[];
  relationshipGoal?: string;
}

async function seedUser(firstName: string, opts: SeedOpts = {}): Promise<string> {
  seq += 1;
  const unique = `${Date.now()}${seq}`.slice(-10);
  const user = await prisma.user.create({
    data: {
      phone:            `+1557${unique}`,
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
      relationshipGoal: opts.relationshipGoal ?? 'Casual Dating',
      languagesSpoken:  ['English'],
      personality:      opts.personality ?? ['Calm'],
      lifestyle:        (opts.lifestyle ?? {}) as object,
      prompts:          (opts.prompts ?? []) as object[],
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
  await prisma.safeDate.deleteMany({ where: { userId: { in: createdIds } } });
  await prisma.trustedContact.deleteMany({ where: { userId: { in: createdIds } } });
  await prisma.crossedPath.deleteMany({ where: { OR: [{ userId: { in: createdIds } }, { crossedId: { in: createdIds } }] } });
  await prisma.swipe.deleteMany({ where: { OR: [{ swiperId: { in: createdIds } }, { targetId: { in: createdIds } }] } });
  await prisma.match.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await prisma.block.deleteMany({ where: { OR: [{ blockerId: { in: createdIds } }, { blockedId: { in: createdIds } }] } });
  await prisma.conversation.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await prisma.user.deleteMany({ where: { id: { in: createdIds } } });
}

// ── Test run ─────────────────────────────────────────────────────────────────
async function run() {
  console.log('\n✨ Tier 2 — Compatibility / Crossed-paths / Safe-Date / Icebreaker integration test\n');

  // ── Compatibility engine ─────────────────────────────────────────────────
  console.log('Compatibility engine');
  const twinLifestyle: Lifestyle = { smoking: 'Never', drinking: 'Socially', workout: 'Daily', diet: 'Vegetarian', sleepSchedule: 'Early Bird' };
  const A = await seedUser('Alice', {
    interests: ['Music', 'Movies', 'Coding', 'Travel', 'Coffee'],
    personality: ['Calm', 'Funny'],
    lifestyle: twinLifestyle,
    relationshipGoal: 'Long-term Relationship',
  });
  const B = await seedUser('Bob', {
    interests: ['Music', 'Movies', 'Gaming', 'Cricket', 'Yoga'],
    personality: ['Calm', 'Adventurous'],
    lifestyle: twinLifestyle,
    relationshipGoal: 'Long-term Relationship',
  });
  const C = await seedUser('Carol', {
    interests: ['Hiking', 'Swimming', 'Pets', 'Dancing', 'Art'],
    personality: ['Extrovert'],
    lifestyle: { smoking: 'Regularly', drinking: 'Frequently', workout: 'Never', diet: 'Non-Vegetarian', sleepSchedule: 'Night Owl' },
    relationshipGoal: 'Exploring',
  });

  const closeScore = await getCompatibilityBetween(A, B);
  const farScore    = await getCompatibilityBetween(A, C);
  check('overlapping profiles score higher than disjoint ones', closeScore.score > farScore.score,
    `close=${closeScore.score} far=${farScore.score}`);
  check('shared interests reported', closeScore.sharedInterests.includes('Music') && closeScore.sharedInterests.includes('Movies'));
  await expectThrows('cannot compute compatibility with self', () => getCompatibilityBetween(A, A), 400);

  await safetyService.block(A, C);
  await expectThrows('blocked pair cannot compute compatibility', () => getCompatibilityBetween(A, C), 403);

  // ── Crossed paths ────────────────────────────────────────────────────────
  console.log('\nCrossed paths');
  const D = await seedUser('Dave');
  const E = await seedUser('Eve');
  const F = await seedUser('Frank');
  await safetyService.block(D, F);

  // Two crossings with E (should dedupe to the latest) and one with F (blocked, should be excluded)
  await prisma.crossedPath.create({ data: { userId: D, crossedId: E, distance: 120, lat: 16.8, lng: 96.1 } });
  await prisma.crossedPath.create({ data: { userId: D, crossedId: E, distance: 80,  lat: 16.8, lng: 96.1 } });
  await prisma.crossedPath.create({ data: { userId: D, crossedId: F, distance: 40,  lat: 16.8, lng: 96.1 } });

  const paths = await proximityService.getCrossedPaths(D, 20);
  check('crossed paths dedupe to one entry per user', paths.filter((p) => p.user.id === E).length === 1);
  check('blocked user excluded from crossed paths', !paths.some((p) => p.user.id === F));
  check('distance is bucketed (fuzzed)', paths.find((p) => p.user.id === E)!.distance % 50 === 0);

  // ── Trusted contacts ─────────────────────────────────────────────────────
  console.log('\nTrusted contacts');
  const G = await seedUser('Grace');
  const contact = await trustedContactService.addContact(G, { name: 'Mom', email: 'mom@example.com', relationship: 'Parent' });
  check('trusted contact created', contact.name === 'Mom');
  check('listContacts includes it', (await trustedContactService.listContacts(G)).some((c) => c.id === contact.id));
  await expectThrows('name is required', () => trustedContactService.addContact(G, { name: '' }), 400);
  await expectThrows('phone or email required', () => trustedContactService.addContact(G, { name: 'No Info' }), 400);

  for (let i = 0; i < 4; i++) {
    await trustedContactService.addContact(G, { name: `Backup ${i}`, email: `backup${i}@example.com` });
  }
  await expectThrows('max trusted contacts enforced', () => trustedContactService.addContact(G, { name: 'One Too Many', email: 'x@example.com' }), 400);

  await trustedContactService.removeContact(G, contact.id);
  check('removed contact no longer listed', !(await trustedContactService.listContacts(G)).some((c) => c.id === contact.id));
  await expectThrows('cannot remove a nonexistent contact', () => trustedContactService.removeContact(G, 'no-such-id'), 404);

  // ── Safe-Date toolkit ────────────────────────────────────────────────────
  console.log('\nSafe-Date toolkit');
  const H = await seedUser('Heidi');
  const momContact = await trustedContactService.addContact(H, { name: 'Mom', email: 'mom2@example.com' });

  const scheduledAt  = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const checkinDueAt = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();

  await expectThrows('safe-date requires at least one trusted contact', () => safeDateService.createDate(H, {
    location: { label: 'Cafe Downtown' }, scheduledAt, checkinDueAt, trustedContactIds: [],
  }), 400);

  const date = await safeDateService.createDate(H, {
    location: { label: 'Cafe Downtown' }, scheduledAt, checkinDueAt, trustedContactIds: [momContact.id],
  });
  check('safe-date created as planned', date.status === 'planned');

  const I = await seedUser('Ivan');
  await expectThrows('non-owner cannot check in', () => safeDateService.checkin(date.id, I), 404);

  const checkedIn = await safeDateService.checkin(date.id, H);
  check('checkin marks date checked_in', checkedIn.status === 'checked_in');
  await expectThrows('cannot check in twice', () => safeDateService.checkin(date.id, H), 400);

  const date2 = await safeDateService.createDate(H, {
    location: { label: 'Riverside Walk' }, scheduledAt, checkinDueAt, trustedContactIds: [momContact.id],
  });
  const sosd = await safeDateService.sos(date2.id, H);
  check('sos marks date as sos', sosd.status === 'sos');
  check('sosTriggeredAt recorded', sosd.sosTriggeredAt !== null);

  // ── Icebreaker ────────────────────────────────────────────────────────────
  console.log('\nIcebreaker');
  await matchService.swipe(A, B, 'like');
  const matchResult = await matchService.swipe(B, A, 'like');
  check('A and B matched for icebreaker test', matchResult.matched === true);

  const matches = await matchService.listMatches(A);
  const matchId = matches.find((m) => m.user.id === B)!.match.id;

  const ice = await generateIcebreaker(matchId, A);
  check('icebreaker returns 3 openers', ice.openers.length === 3);
  check('icebreaker references a shared interest', ice.basedOn.some((b) => b.startsWith('interest:')));

  await expectThrows('icebreaker rejects non-member', () => generateIcebreaker(matchId, C), 404);

  const J = await seedUser('Judy');
  await matchService.swipe(A, J, 'like'); // one-sided, no match
  const oneSided = await matchService.listMatches(A);
  check('no match exists between A and J', !oneSided.some((m) => m.user.id === J));
}

run()
  .catch((e) => { console.error('\n💥 Unexpected error:', e); failed++; })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
    console.log(`\n──────────────────────────────\n  ${passed} passed, ${failed} failed\n`);
    process.exit(failed ? 1 : 0);
  });
