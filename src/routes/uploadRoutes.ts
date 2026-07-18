import { Router } from 'express';
import * as uploadController from '../controllers/uploadController';

const router = Router();

// Public — used pre-registration during onboarding, before the client has an account.
router.post('/uploads/sign', uploadController.signUpload);

export default router;
