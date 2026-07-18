import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as deviceController from '../controllers/deviceController';

const router = Router();

router.use(requireAuth);

router.post('/devices',       deviceController.registerDevice);   // { token, platform: ios|android|web }
router.delete('/devices/:token', deviceController.unregisterDevice);

export default router;
