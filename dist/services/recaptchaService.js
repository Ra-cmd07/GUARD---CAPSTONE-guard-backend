"use strict";
/**
 * Google reCAPTCHA v3 Verification Service
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyRecaptcha = verifyRecaptcha;
exports.verifyRecaptchaMiddleware = verifyRecaptchaMiddleware;
const axios_1 = __importDefault(require("axios"));
const RECAPTCHA_SECRET_KEY = process.env.RECAPTCHA_SECRET_KEY;
const RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';
const MIN_SCORE_THRESHOLD = 0.5; // reCAPTCHA v3 score threshold (0.0 - 1.0)
/**
 * Verify reCAPTCHA token with Google
 */
async function verifyRecaptcha(token, remoteIp) {
    try {
        if (!RECAPTCHA_SECRET_KEY) {
            console.error('❌ reCAPTCHA secret key not configured');
            return {
                success: false,
                message: 'reCAPTCHA not configured',
            };
        }
        if (!token) {
            return {
                success: false,
                message: 'reCAPTCHA token is required',
            };
        }
        console.log('🔍 Verifying reCAPTCHA token...');
        // Send verification request to Google
        const params = new URLSearchParams({
            secret: RECAPTCHA_SECRET_KEY,
            response: token,
        });
        if (remoteIp) {
            params.append('remoteip', remoteIp);
        }
        const response = await axios_1.default.post(RECAPTCHA_VERIFY_URL, params.toString(), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
        });
        const data = response.data;
        if (!data.success) {
            console.error('❌ reCAPTCHA verification failed:', data['error-codes']);
            return {
                success: false,
                message: 'reCAPTCHA verification failed',
            };
        }
        const score = data.score || 0;
        console.log(`✅ reCAPTCHA verified - Score: ${score}`);
        // Check if score meets threshold (reCAPTCHA v3)
        if (score < MIN_SCORE_THRESHOLD) {
            console.warn(`⚠️ reCAPTCHA score too low: ${score} (threshold: ${MIN_SCORE_THRESHOLD})`);
            return {
                success: false,
                score,
                message: 'Suspicious activity detected. Please try again.',
            };
        }
        return {
            success: true,
            score,
            message: 'reCAPTCHA verified successfully',
        };
    }
    catch (error) {
        console.error('❌ Error verifying reCAPTCHA:', error.message);
        return {
            success: false,
            message: 'Failed to verify reCAPTCHA',
        };
    }
}
/**
 * Middleware-friendly reCAPTCHA verification
 */
async function verifyRecaptchaMiddleware(token, ipAddress) {
    const result = await verifyRecaptcha(token, ipAddress);
    return result.success;
}
