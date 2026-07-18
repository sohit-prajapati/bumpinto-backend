/**
 * Integration test for Tier 0 — Swipe / Match / Discovery + chat match-gating.
 * Runs against the real database. Seeds throwaway users, exercises every flow,
 * asserts outcomes, then cleans up after itself.
 *
 *   npm run test:matching
 */
import prisma from '../src/config/database';
import * as matchService from '../src/services/matchService';
import * as chatService from '../src/services/chatService';
import MatchStore from '../src/models/Match';
import { AppError } from '../src/types';

// ── Tiny assertion harness ──────────────────────────────────────────────────
let passed = 0;
let failed = 0;

const ok   = (name: string) => { passed++; console.log(`  ✓ ${name}`); };
const fail = (name: string, detail: string) => { failed++; console.log(`  ✗ ${name}\n      → ${detail}`); };

const check = (name: string, cond: boolean, detail = 'assertion failed') =>
  cond ? ok(name) : fail(name, detail);

async function expectThrows(name: string, fn: () => Promise<unknown>, status?: number) {
  try {
    await fn();
    fail(name, 'expected an error but none was thrown');
  } catch (e) {
    const err = e as AppError;
    if (status && err.statusCode !== status) {
      fail(name, `threw ${err.statusCode} (${err.message}), expected ${status}`);
    } else {
      ok(name);
    }
  }
}

// ── User factory ─────────────────────────────────────────────────────────────
const createdIds: string[] = [];
let seq = 0;

interface SeedOpts {
  firstName: string;
  gender?: string;
  coordinates?: { lat: number; lng: number };
  invisibleMode?: boolean;
  pauseDiscovery?: boolean;
}

async function seedUser(opts: SeedOpts): Promise<string> {
  seq += 1;
  const unique = `${Date.now()}${seq}`.slice(-10);
  const user = await prisma.user.create({
    data: {
      phone:            `+1555${unique}`,
      password:         'hashed_test_password',
      firstName:        opts.firstName,
      dateOfBirth:      new Date('1995-01-01'),
      age:              30,
      gender:           opts.gender ?? 'Male',
      interestedIn:     'Everyone',
      city:             'Yangon',
      bio:              'Integration-test user — safe to delete. Long enough bio string.',
      zodiacSign:       'Capricorn',
      interests:        ['Music', 'Movies', 'Coding', 'Travel', 'Coffee'],
      relationshipGoal: 'Casual Dating',
      languagesSpoken:  ['English'],
      personality:      ['Calm'],
      verification:     { phoneVerified: true, emailVerified: false, photoVerified: false, identityVerified: false },
      location:         { city: 'Yangon', coordinates: opts.coordinates ?? { lat: 16.8, lng: 96.1 } },
      privacy: {
        hideAge: false, hideDistance: false, hideOnlineStatus: false, hideLastSeen: false,
        pauseDiscovery: opts.pauseDiscovery ?? false,
        disableCrossedPaths: false,
        invisibleMode: opts.invisibleMode ?? false,
      },
      isActive: true,
    },
  });
  createdIds.push(user.id);
  return user.id;
}

async function cleanup() {
  // prisma client may not have generated typings for the swipe model in some envs;
  // use a typed escape hatch to ensure the cleanup runs regardless.
  await (prisma as any).swipe.deleteMany({ where: { OR: [{ swiperId: { in: createdIds } }, { targetId: { in: createdIds } }] } });
  await (prisma as any).match.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await (prisma as any).conversation.deleteMany({ where: { OR: [{ userAId: { in: createdIds } }, { userBId: { in: createdIds } }] } });
  await prisma.user.deleteMany({ where: { id: { in: createdIds } } });
}

// ── Test run ─────────────────────────────────────────────────────────────────
async function run() {
  console.log('\n🧪  Tier 0 — Matching & Discovery integration test\n');

  // Seed: A & B close together, C far away, D invisible, E paused
  const A = await seedUser({ firstName: 'Alice', gender: 'Female', coordinates: { lat: 16.800, lng: 96.100 } });
  const B = await seedUser({ firstName: 'Bob',   gender: 'Male',   coordinates: { lat: 16.801, lng: 96.101 } });
  const C = await seedUser({ firstName: 'Carol', gender: 'Female', coordinates: { lat: 17.500, lng: 97.000 } });
  const D = await seedUser({ firstName: 'Dave',  gender: 'Male',   invisibleMode: true });
  const E = await seedUser({ firstName: 'Eve',   gender: 'Female', pauseDiscovery: true });

  // 1 — Discovery excludes self + privacy opt-outs
  console.log('Discovery');
  let deck = await matchService.getDiscovery(A, 20, 0);
  const deckIds = deck.map((p) => p.id);
  check('includes Bob',          deckIds.includes(B));
  check('includes Carol',        deckIds.includes(C));
  check('excludes self (Alice)', !deckIds.includes(A));
  check('excludes invisible Dave', !deckIds.includes(D));
  check('excludes paused Eve',     !deckIds.includes(E));
  check('strips coordinates from cards', !!deck[0] && !('coordinates' in deck[0].location));

  // 2 — Distance sort: Bob (near) before Carol (far)
  check('nearest first (Bob before Carol)', deckIds.indexOf(B) < deckIds.indexOf(C));
  check('distance is computed', typeof deck.find((p) => p.id === B)!.distance === 'number');

  // 3 — Alice likes Bob → no match yet
  console.log('\nSwiping');
  let res = await matchService.swipe(A, B, 'like');
  check('like without reciprocation is not a match', res.matched === false);

  // 4 — Bob no longer appears in Alice's deck
  deck = await matchService.getDiscovery(A, 20, 0);
  check('swiped Bob removed from deck', !deck.map((p) => p.id).includes(B));

  // 5 — Bob sees Alice in likes-received
  const bobLikes = await matchService.likesReceived(B);
  check('Bob sees Alice in likes received', bobLikes.map((p) => p.id).includes(A));

  // 6 — Bob likes Alice back → match + conversation
  res = await matchService.swipe(B, A, 'like');
  check('reciprocated like creates a match', res.matched === true);
  check('match returns a conversationId', !!res.conversationId);
  check('match returns the other user', res.user?.id === A);
  const conversationId = res.conversationId!;

  // 7 — areMatched is true
  check('areMatched(Alice,Bob) is true', await MatchStore.areMatched(A, B));

  // 8 — Matches list
  console.log('\nMatches');
  const aliceMatches = await matchService.listMatches(A);
  check('Alice has exactly one match', aliceMatches.length === 1);
  check('match is with Bob', aliceMatches[0]?.user.id === B);
  check('match carries the conversationId', aliceMatches[0]?.match.conversationId === conversationId);
  const matchId = aliceMatches[0].match.id;

  // 9 — Chat is allowed between matches
  console.log('\nChat match-gating');
  const sent = await chatService.sendMessage(conversationId, A, 'Hey Bob!');
  check('matched users can message', sent.message.content === 'Hey Bob!');

  // 10 — Cannot open a conversation with a non-match
  await expectThrows('cannot open conversation with non-match (Carol)',
    () => chatService.getOrCreateConversation(A, C), 403);

  // 11 — Pass on Carol
  console.log('\nPass + Rewind');
  res = await matchService.swipe(A, C, 'pass');
  check('pass is never a match', res.matched === false);
  deck = await matchService.getDiscovery(A, 20, 0);
  check('passed Carol removed from deck', !deck.map((p) => p.id).includes(C));

  // 12 — Rewind restores Carol
  const rew = await matchService.rewind(A);
  check('rewind reports the restored user', rew.restoredUserId === C);
  deck = await matchService.getDiscovery(A, 20, 0);
  check('Carol back in deck after rewind', deck.map((p) => p.id).includes(C));

  // 13 — Unmatch locks the conversation
  console.log('\nUnmatch');
  await matchService.unmatch(matchId, A);
  check('areMatched is false after unmatch', !(await MatchStore.areMatched(A, B)));
  await expectThrows('messaging blocked after unmatch',
    () => chatService.sendMessage(conversationId, A, 'still there?'), 403);

  // 14 — Self-swipe guard
  await expectThrows('cannot swipe on yourself', () => matchService.swipe(A, A, 'like'), 400);
}

run()
  .catch((e) => { console.error('\n💥 Unexpected error:', e); failed++; })
  .finally(async () => {
    await cleanup();
    await prisma.$disconnect();
    console.log(`\n──────────────────────────────\n  ${passed} passed, ${failed} failed\n`);
    process.exit(failed ? 1 : 0);
  });
