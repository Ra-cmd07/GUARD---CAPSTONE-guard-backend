import { Router } from 'express';
import { register, getMe, changePassword } from '../controllers/authController';
import { 
  login, 
  verifyOTPAndLogin, 
  resendOTPHandler, 
  logout, 
  validateSessionHandler,
  pingSession 
} from '../controllers/secureAuthController';
import { protect } from '../middleware/authMiddleware';

const router = Router();

// ===== Secure Authentication Routes (IoT Security Implementation) =====
router.post('/login',            login);                    // Step 1: Username/Password + reCAPTCHA → Send OTP
router.post('/verify-otp',       verifyOTPAndLogin);        // Step 2: Verify OTP → Complete Login
router.post('/resend-otp',       resendOTPHandler);         // Resend OTP if needed
router.post('/logout',           logout);                   // Logout - Terminate session
router.post('/validate-session', validateSessionHandler);   // Check if session is still valid
router.post('/ping-session',     pingSession);              // Update session activity (extend timeout)

// ===== Legacy/Other Routes =====
router.post('/register',         register);
router.get('/me',                protect, getMe);
router.post('/change-password',  protect, changePassword);

export default router;
