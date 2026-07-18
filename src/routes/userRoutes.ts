import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as userController from '../controllers/userController';

const router = Router();

router.use(requireAuth);

router.get('/me',             userController.getMe);
router.patch('/me/privacy',   userController.updatePrivacy);   // partial Privacy flags
router.delete('/me',          userController.deleteAccount);   // GDPR — irreversible
router.get('/me/viewers',     userController.listViewers);     // who-viewed-me — gated on premium
router.get('/presence',       userController.getPresence);     // ?userIds=a,b,c — initial online snapshot
// Generic /:id routes must come after all literal /me* and /presence routes above
router.get('/:id/compatibility', userController.getCompatibility);
router.get('/:id',            userController.viewProfile);     // records a profile view

export default router;
