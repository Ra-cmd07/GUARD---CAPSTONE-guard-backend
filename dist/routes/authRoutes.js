"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authController_1 = require("../controllers/authController");
const secureAuthController_1 = require("../controllers/secureAuthController");
const authMiddleware_1 = require("../middleware/authMiddleware");
const router = (0, express_1.Router)();
// ===== Secure Authentication Routes (IoT Security Implementation) =====
router.post('/login', secureAuthController_1.login); // Step 1: Username/Password + reCAPTCHA → Send OTP
router.post('/verify-otp', secureAuthController_1.verifyOTPAndLogin); // Step 2: Verify OTP → Complete Login
router.post('/resend-otp', secureAuthController_1.resendOTPHandler); // Resend OTP if needed
router.post('/logout', secureAuthController_1.logout); // Logout - Terminate session
router.post('/validate-session', secureAuthController_1.validateSessionHandler); // Check if session is still valid
router.post('/ping-session', secureAuthController_1.pingSession); // Update session activity (extend timeout)
// ===== Legacy/Other Routes =====
router.post('/register', authController_1.register);
router.get('/me', authMiddleware_1.protect, authController_1.getMe);
router.post('/change-password', authMiddleware_1.protect, authController_1.changePassword);
exports.default = router;
