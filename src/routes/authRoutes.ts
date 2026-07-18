import { Router } from 'express';
import * as authController from '../controllers/authController';
import validate from '../middlewares/validate';
import {
  validateSendOTP,
  validateVerifyOTP,
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
} from '../validators/authValidator';

const router = Router();

router.post('/send-otp',        validate(validateSendOTP),        authController.sendOTP);
router.post('/verify-otp',      validate(validateVerifyOTP),      authController.verifyOTP);
router.post('/register',        validate(validateRegister), authController.register);
router.post('/login',           validate(validateLogin),           authController.login);
router.post('/admin-login',      validate(validateLogin),           authController.adminLogin);
router.post('/forgot-password', validate(validateForgotPassword), authController.forgotPassword);
router.post('/reset-password',  validate(validateResetPassword),  authController.resetPassword);

export default router;
