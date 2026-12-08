"use strict";
/**
 * OTP Service
 * Handles OTP generation, storage, verification
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateOTP = generateOTP;
exports.createAndSendOTP = createAndSendOTP;
exports.verifyOTP = verifyOTP;
exports.resendOTP = resendOTP;
exports.cleanupExpiredOTPs = cleanupExpiredOTPs;
const db_1 = __importDefault(require("../lib/db"));
const emailService_1 = require("./emailService");
const OTP_EXPIRY_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 5;
/**
 * Generate random 6-digit OTP
 */
function generateOTP() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}
/**
 * Create and send OTP to user's email
 */
async function createAndSendOTP(userId, email, purpose = 'login', userName) {
    try {
        // Generate OTP
        const otpCode = generateOTP();
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
        const expiresAtStr = expiresAt.toISOString().slice(0, 19).replace('T', ' ');
        console.log(`🔐 Creating OTP for user ${userId}, email: ${email}`);
        // Delete any existing unverified OTPs for this user
        await db_1.default.execute('DELETE FROM otp_codes WHERE user_id = ? AND verified = FALSE', [userId]);
        // Store OTP in database
        const [result] = await db_1.default.execute(`INSERT INTO otp_codes (user_id, email, code, purpose, expires_at) 
       VALUES (?, ?, ?, ?, ?)`, [userId, email, otpCode, purpose, expiresAtStr]);
        const otpId = result.insertId;
        // Send OTP via email
        const emailSent = await (0, emailService_1.sendOTPEmail)(email, otpCode, userName);
        if (!emailSent) {
            return {
                success: false,
                message: 'Failed to send OTP email. Please try again.',
            };
        }
        console.log(`✅ OTP created and sent: ID ${otpId}`);
        return {
            success: true,
            message: 'OTP sent successfully to your email.',
            otpId,
        };
    }
    catch (error) {
        console.error('❌ Error creating OTP:', error);
        return {
            success: false,
            message: 'Failed to generate OTP. Please try again.',
        };
    }
}
/**
 * Verify OTP code
 */
async function verifyOTP(userId, otpCode) {
    try {
        console.log(`🔍 Verifying OTP for user ${userId}, code: ${otpCode}`);
        // Find the most recent unverified OTP for this user
        const [rows] = await db_1.default.execute(`SELECT id, code, expires_at, attempts 
       FROM otp_codes 
       WHERE user_id = ? AND verified = FALSE 
       ORDER BY created_at DESC 
       LIMIT 1`, [userId]);
        if (rows.length === 0) {
            return {
                success: false,
                message: 'No OTP found. Please request a new one.',
            };
        }
        const otp = rows[0];
        // Check if OTP has expired
        if (new Date(otp.expires_at) < new Date()) {
            await db_1.default.execute('DELETE FROM otp_codes WHERE id = ?', [otp.id]);
            return {
                success: false,
                message: 'OTP has expired. Please request a new one.',
            };
        }
        // Check max attempts
        if (otp.attempts >= MAX_OTP_ATTEMPTS) {
            await db_1.default.execute('DELETE FROM otp_codes WHERE id = ?', [otp.id]);
            return {
                success: false,
                message: 'Too many failed attempts. Please request a new OTP.',
            };
        }
        // Verify OTP code
        if (otp.code !== otpCode) {
            // Increment failed attempts
            await db_1.default.execute('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [otp.id]);
            const remaining = MAX_OTP_ATTEMPTS - (otp.attempts + 1);
            return {
                success: false,
                message: `Invalid OTP code. ${remaining} attempt(s) remaining.`,
            };
        }
        // OTP is valid - mark as verified
        await db_1.default.execute('UPDATE otp_codes SET verified = TRUE, verified_at = NOW() WHERE id = ?', [otp.id]);
        console.log(`✅ OTP verified successfully for user ${userId}`);
        return {
            success: true,
            message: 'OTP verified successfully.',
        };
    }
    catch (error) {
        console.error('❌ Error verifying OTP:', error);
        return {
            success: false,
            message: 'Failed to verify OTP. Please try again.',
        };
    }
}
/**
 * Resend OTP (delete old and create new)
 */
async function resendOTP(userId, email, userName) {
    console.log(`🔄 Resending OTP for user ${userId}`);
    return await createAndSendOTP(userId, email, 'login', userName);
}
/**
 * Clean up expired OTPs
 */
async function cleanupExpiredOTPs() {
    try {
        const [result] = await db_1.default.execute('DELETE FROM otp_codes WHERE expires_at < NOW() OR verified = TRUE');
        console.log(`🧹 Cleaned up ${result.affectedRows} expired/used OTP codes`);
    }
    catch (error) {
        console.error('❌ Error cleaning up OTPs:', error);
    }
}
