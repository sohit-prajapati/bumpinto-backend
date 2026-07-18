import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as safetyController from '../controllers/safetyController';

const router = Router();

router.use(requireAuth);

// Blocking
router.post('/blocks',            safetyController.block);        // { userId }
router.get('/blocks',             safetyController.listBlocked);
router.delete('/blocks/:userId',  safetyController.unblock);

// Reporting
router.post('/reports',           safetyController.report);       // { userId, reason, details?, messageId? }
router.get('/reports',            safetyController.listMyReports);

export default router;
