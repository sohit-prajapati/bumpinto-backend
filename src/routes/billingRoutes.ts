import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as billingController from '../controllers/billingController';

const router = Router();

router.use(requireAuth);

// Stub billing — no real payment processor wired up yet.
router.post('/billing/subscribe', billingController.subscribe); // { tier: 'free'|'premium', days? }
router.post('/billing/cancel',    billingController.cancel);
router.get('/billing/status',     billingController.getStatus);

export default router;
