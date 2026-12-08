/**
 * OTP Service
 * Handles OTP generation, storage, verification
 */

import pool from '../lib/db';
import { sendOTPEmail } from './emailService';

const OTP_EXPIRY_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 5;

/**
 * Generate random 6-digit OTP
 */
export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Create and send OTP to user's email
 */
export async function createAndSendOTP(
  userId: number,
  email: string,
  purpose: string = 'login',
  userName?: string
): Promise<{ success: boolean; message: string; otpId?: number }> {
  try {
    // Generate OTP
    const otpCode = generateOTP();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    const expiresAtStr = expiresAt.toISOString().slice(0, 19).replace('T', ' ');

    console.log(`🔐 Creating OTP for user ${userId}, email: ${email}`);

    // Delete any existing unverified OTPs for this user
    await pool.execute(
      'DELETE FROM otp_codes WHERE user_id = ? AND verified = FALSE',
      [userId]
    );

    // Store OTP in database
    const [result] = await pool.execute(
      `INSERT INTO otp_codes (user_id, email, code, purpose, expires_at) 
       VALUES (?, ?, ?, ?, ?)`,
      [userId, email, otpCode, purpose, expiresAtStr]
    ) as any[];

    const otpId = result.insertId;

    // Send OTP via email
    const emailSent = await sendOTPEmail(email, otpCode, userName);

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
  } catch (error: any) {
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
export async function verifyOTP(
  userId: number,
  otpCode: string
): Promise<{ success: boolean; message: string }> {
  try {
    console.log(`🔍 Verifying OTP for user ${userId}, code: ${otpCode}`);

    // Find the most recent unverified OTP for this user
    const [rows] = await pool.execute(
      `SELECT id, code, expires_at, attempts 
       FROM otp_codes 
       WHERE user_id = ? AND verified = FALSE 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [userId]
    ) as any[];

    if (rows.length === 0) {
      return {
        success: false,
        message: 'No OTP found. Please request a new one.',
      };
    }

    const otp = rows[0];

    // Check if OTP has expired
    if (new Date(otp.expires_at) < new Date()) {
      await pool.execute('DELETE FROM otp_codes WHERE id = ?', [otp.id]);
      return {
        success: false,
        message: 'OTP has expired. Please request a new one.',
      };
    }

    // Check max attempts
    if (otp.attempts >= MAX_OTP_ATTEMPTS) {
      await pool.execute('DELETE FROM otp_codes WHERE id = ?', [otp.id]);
      return {
        success: false,
        message: 'Too many failed attempts. Please request a new OTP.',
      };
    }

    // Verify OTP code
    if (otp.code !== otpCode) {
      // Increment failed attempts
      await pool.execute(
        'UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?',
        [otp.id]
      );

      const remaining = MAX_OTP_ATTEMPTS - (otp.attempts + 1);
      return {
        success: false,
        message: `Invalid OTP code. ${remaining} attempt(s) remaining.`,
      };
    }

    // OTP is valid - mark as verified
    await pool.execute(
      'UPDATE otp_codes SET verified = TRUE, verified_at = NOW() WHERE id = ?',
      [otp.id]
    );

    console.log(`✅ OTP verified successfully for user ${userId}`);

    return {
      success: true,
      message: 'OTP verified successfully.',
    };
  } catch (error: any) {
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
export async function resendOTP(
  userId: number,
  email: string,
  userName?: string
): Promise<{ success: boolean; message: string }> {
  console.log(`🔄 Resending OTP for user ${userId}`);
  return await createAndSendOTP(userId, email, 'login', userName);
}

/**
 * Clean up expired OTPs
 */
export async function cleanupExpiredOTPs(): Promise<void> {
  try {
    const [result] = await pool.execute(
      'DELETE FROM otp_codes WHERE expires_at < NOW() OR verified = TRUE'
    ) as any[];
    console.log(`🧹 Cleaned up ${result.affectedRows} expired/used OTP codes`);
  } catch (error: any) {
    console.error('❌ Error cleaning up OTPs:', error);
  }
}
