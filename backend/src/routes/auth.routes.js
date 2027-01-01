import { Router } from 'express';
import {
  changeCurrentPassword,
  forgotPasswordRequest,
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  registerUser,
  resendVerificationEmail,
  verifyEmail,
} from '../controller/auth.controller.js';
import { validate } from '../middlewares/validator.middleware.js';
import {
  changePasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resendVerificationSchema,
} from './auth.schemas.js';
import { upload } from '../middlewares/multer.middleware.js';
import { verifyJwt } from '../middlewares/auth.middleswares.js';
import { authRateLimiter } from '../middlewares/rate-limit.middleware.js';

const router = Router();

router
  .route('/register')
  .post(authRateLimiter, upload.single('avatar'), validate(registerSchema), registerUser);
router.route('/verify/:token').get(authRateLimiter, verifyEmail);
router
  .route('/resent-verification')
  .post(authRateLimiter, upload.none(), validate(resendVerificationSchema), resendVerificationEmail);
router.route('/loginUser').post(authRateLimiter, upload.none(), validate(loginSchema), loginUser);
router.route('/logoutUser').post(verifyJwt, logoutUser);
router
  .route('/refreshAccessToken')
  .post(authRateLimiter, validate(refreshTokenSchema), refreshAccessToken);
router.route('/Profile').get(verifyJwt, getCurrentUser);
router.route('/forgotPassword').get(authRateLimiter, verifyJwt, forgotPasswordRequest);
router
  .route('/changePassword/:token')
  .post(authRateLimiter, upload.none(), validate(changePasswordSchema), changeCurrentPassword);

export default router;
