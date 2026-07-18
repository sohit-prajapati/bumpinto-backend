import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as matchController from '../controllers/matchController';

const router = Router();

router.use(requireAuth);

// Discovery deck  ?limit=20&offset=0
router.get('/discovery',        matchController.getDiscovery);
// Small curated top-N by compatibility score, recomputed live
router.get('/discovery/daily-picks', matchController.getDailyPicks);

// Swipe on someone  { targetId, action: like|pass|superlike }
router.post('/swipes',          matchController.swipe);
// Undo the last swipe
router.post('/swipes/rewind',   matchController.rewind);

// Mutual matches
router.get('/matches',          matchController.listMatches);
// Unmatch (locks the conversation)
router.delete('/matches/:matchId', matchController.unmatch);
// AI-assisted (template-based) opener from shared interests/prompts/lifestyle
router.post('/matches/:matchId/icebreaker', matchController.icebreaker);
// Gated photo reveal — { messageCount, threshold, eligible, myRevealed, theirRevealed }
router.get('/matches/:matchId/reveal-status', matchController.getRevealStatus);

// People who liked me but I haven't swiped yet
router.get('/likes/received',   matchController.likesReceived);

export default router;
