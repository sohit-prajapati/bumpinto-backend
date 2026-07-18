/**
 * Integration test for Tier 1 — Block / Report / Privacy / GDPR delete.
 * Runs against the real database, seeds throwaway users, asserts every flow,
 * then cleans up after itself.
 *
 *   npm run test:safety
 */
import prisma from '../src/config/database';
import * as matchService from '../src/services/matchService';
import * as chatService from '../src/services/chatService';
import * as safetyService from '../src/services/safetyService';
import * as userService from '../src/services/userService';
import MatchStore from '../src/models/Match';
import BlockStore from '../src/models/Block';
import { AppError } from '../src/types';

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

async function seedUser(firstName: string, opts: { invisibleMode?: boolean } = {}): Promise<string> {
  seq += 1;
  const unique = `${Date.now()}${seq}`.slice(-10);
  const user = await prisma.user.create({
    data: {
      phone:            `+1556${unique}`,
      password:         'hashed_test_password',
      firstName,
      dateOfBirth:      new Date('1995-01-01'),
      age:              30,
      gender:           'Male',
      interestedIn:     'Everyone',
      city:             'Yangon',
      bio:              'Integration-test user — safe to delete. Long enough bio string.',
      zodiacSign:       'Capricorn',
      interests:        ['Music', 'Movies', 'Coding', 'Travel', 'Coffee'],
      relationshipGoal: 'Casual Dating',
      languagesSpoken:  ['English'],
      personality:      ['Calm'],
      verification:     { phoneVerified: true, emailVerified: false, photoVerified: false, identityVerified: false },
      location:         { city: 'Yangon', coordinates: { lat: 16.8, lng: 96.1 } },
      privacy: {
        hideAge: false, hideDistance: false, hideOnlineStatus: false, hideLastSeen: false,
        pauseDiscovery: false, disableCrossedPaths: false, invisibleMode: opts.invisibleMode ?? false,
      },
      isActive: true,
    },
  });
  createdIds.push(user.id);
  return user.id;
}

async function cleanup() {
  await prisma.swipe.deleteMany({ where: { OR: [{ swiperId: { in: createdIds } }, { targetId: { in: createdIds } }] } });
  await prisma.match.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await prisma.block.deleteMany({ where: { OR: [{ blockerId: { in: createdIds } }, { blockedId: { in: createdIds } }] } });
  await prisma.report.deleteMany({ where: { OR: [{ reporterId: { in: createdIds } }, { reportedId: { in: createdIds } }] } });
  await prisma.conversation.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await prisma.user.deleteMany({ where: { id: { in: createdIds } } });
}

// ── Test run ─────────────────────────────────────────────────────────────────
async function run() {
  console.log('\n🛡️  Tier 1 — Safety & Privacy integration test\n');

  const A = await seedUser('Alice');
  const B = await seedUser('Bob');
  const C = await seedUser('Carol');
  const D = await seedUser('Dave');

  // ── Block tears down an existing match ──────────────────────────────────────
  console.log('Block tears down a match');
  await matchService.swipe(A, B, 'like');
  const m = await matchService.swipe(B, A, 'like');
  check('A and B matched first', m.matched === true);
  const convId = m.conversationId!;
  await chatService.sendMessage(convId, A, 'hi before block'); // allowed

  await safetyService.block(A, B);
  check('match deactivated after block', !(await MatchStore.areMatched(A, B)));
  await expectThrows('blocker cannot message blocked', () => chatService.sendMessage(convId, A, 'still there?'), 403);
  await expectThrows('blocked cannot message blocker', () => chatService.sendMessage(convId, B, 'hello?'), 403);
  await expectThrows('cannot re-open conversation when blocked', () => chatService.getOrCreateConversation(A, B), 403);
  await expectThrows('cannot swipe a blocked user', () => matchService.swipe(A, B, 'like'), 403);

  // ── Block hides both users from discovery ───────────────────────────────────
  console.log('\nBlock hides users from discovery (both directions)');
  const F = await seedUser('Frank');
  const G = await seedUser('Grace');
  await safetyService.block(F, G);
  const fDeck = (await matchService.getDiscovery(F, 50, 0)).map((p) => p.id);
  const gDeck = (await matchService.getDiscovery(G, 50, 0)).map((p) => p.id);
  check('blocker F does not see G', !fDeck.includes(G));
  check('blocked G does not see F', !gDeck.includes(F));
  check('listBlocked(F) contains G', (await safetyService.listBlocked(F)).some((u) => u.id === G));

  // ── Unblock restores visibility ─────────────────────────────────────────────
  await safetyService.unblock(F, G);
  check('isBlockedEitherWay false after unblock', !(await BlockStore.isBlockedEitherWay(F, G)));
  check('G visible to F again after unblock', (await matchService.getDiscovery(F, 50, 0)).map((p) => p.id).includes(G));

  // ── Reporting ───────────────────────────────────────────────────────────────
  console.log('\nReporting');
  const rep = await safetyService.report({ reporterId: A, reportedId: C, reason: 'harassment', details: 'spammy DMs' });
  check('report created with pending status', rep.status === 'pending');
  check('listMyReports includes it', (await safetyService.listMyReports(A)).some((r) => r.id === rep.id));
  await expectThrows('cannot report yourself', () => safetyService.report({ reporterId: A, reportedId: A, reason: 'spam' }), 400);
  await expectThrows('invalid reason rejected', () => safetyService.report({ reporterId: A, reportedId: C, reason: 'nonsense' as never }), 400);
  await expectThrows('reporting missing user 404', () => safetyService.report({ reporterId: A, reportedId: 'no-such-id', reason: 'spam' }), 404);

  // ── Privacy controls ──────────────────────────────────────────────────────────
  console.log('\nPrivacy controls');
  const updated = await userService.updatePrivacy(D, { invisibleMode: true });
  check('invisibleMode persisted', updated.privacy.invisibleMode === true);
  const observerDeck = (await matchService.getDiscovery(C, 50, 0)).map((p) => p.id);
  check('invisible user hidden from others', !observerDeck.includes(D));
  await expectThrows('unknown privacy key rejected', () => userService.updatePrivacy(D, { bogus: true }), 400);
  await expectThrows('non-boolean privacy value rejected', () => userService.updatePrivacy(D, { hideAge: 'yes' }), 400);

  // ── GDPR account deletion ───────────────────────────────────────────────────
  console.log('\nGDPR account deletion');
  const Z = await seedUser('Zara');
  await matchService.swipe(Z, A, 'like');
  await matchService.swipe(A, Z, 'like');     // Z↔A match + conversation
  await safetyService.block(Z, B);            // a block by Z
  await safetyService.report({ reporterId: Z, reportedId: C, reason: 'spam' }); // a report by Z

  await userService.deleteAccount(Z);
  check('user row removed', (await prisma.user.findUnique({ where: { id: Z } })) === null);
  check('swipes referencing user removed',  (await prisma.swipe.count({ where: { OR: [{ swiperId: Z }, { targetId: Z }] } })) === 0);
  check('matches referencing user removed', (await prisma.match.count({ where: { OR: [{ userAId: Z }, { userBId: Z }] } })) === 0);
  check('blocks referencing user removed',  (await prisma.block.count({ where: { OR: [{ blockerId: Z }, { blockedId: Z }] } })) === 0);
  check('reports referencing user removed', (await prisma.report.count({ where: { OR: [{ reporterId: Z }, { reportedId: Z }] } })) === 0);
  check('conversations referencing user removed', (await prisma.conversation.count({ where: { OR: [{ userAId: Z }, { userBId: Z }] } })) === 0);
}

run()
  .catch((e) => { console.error('\n💥 Unexpected error:', e); failed++; })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
    console.log(`\n──────────────────────────────\n  ${passed} passed, ${failed} failed\n`);
    process.exit(failed ? 1 : 0);
  });
