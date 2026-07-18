import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import { requireAdmin } from '../middlewares/admin';
import * as adminController from '../controllers/adminController';

const router = Router();

router.use(requireAuth, requireAdmin);

router.get('/me',        adminController.getMe);
router.get('/dashboard', adminController.getDashboard);

// { search?, limit?, offset? } query params
router.get('/users',                    adminController.listUsers);
router.get('/users/:userId',            adminController.getUser);
router.post('/users/:userId/deactivate', adminController.deactivateUser);
router.post('/users/:userId/reactivate', adminController.reactivateUser);
router.delete('/users/:userId',          adminController.deleteUser);
router.post('/users/:userId/verify-photo', adminController.verifyUserPhoto);
router.post('/users/:userId/grant-premium', adminController.grantPremium);  // { days? }
router.post('/users/:userId/revoke-premium', adminController.revokePremium);

// ?status= query param — pending | reviewing | resolved | dismissed
router.get('/reports',                   adminController.listReports);
router.post('/reports/:reportId/status', adminController.setReportStatus); // { status }

router.get('/actions', adminController.listActions); // ?limit=

// ?limit=&offset= — events awaiting approval, hidden from the app until reviewed
router.get('/events/pending',           adminController.listPendingEvents);
router.post('/events/:eventId/approve', adminController.approveEvent);
router.post('/events/:eventId/reject',  adminController.rejectEvent); // { reason? }

export default router;
