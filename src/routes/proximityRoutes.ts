import { Router } from 'express';
import { requireAuth } from '../middlewares/auth';
import * as proximityController from '../controllers/proximityController';

const router = Router();

router.use(requireAuth);

// Recent crossed-paths  ?limit=20
router.get('/crossed-paths', proximityController.getCrossedPaths);

export default router;
