import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as safeDateController from '../controllers/safeDateController';

const router = Router();

router.use(requireAuth);

// { location: { label, lat?, lng? }, scheduledAt, checkinDueAt, trustedContactIds, withUserId?, matchId? }
router.post('/dates',            safeDateController.createDate);
router.get('/dates',             safeDateController.listDates);
router.post('/dates/:id/checkin', safeDateController.checkin);
router.post('/dates/:id/sos',    safeDateController.sos);

export default router;
