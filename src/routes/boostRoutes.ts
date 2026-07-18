import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as boostController from '../controllers/boostController';

const router = Router();

router.use(requireAuth);

router.post('/boost/activate', boostController.activate); // premium-gated
router.get('/boost/status',    boostController.getStatus);

export default router;
