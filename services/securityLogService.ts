/**
 * Security Logging Service
 * Logs all security-related events for audit trail
 */

import pool from '../lib/db';

export type SecurityEventType =
  | 'login_attempt'
  | 'login_success'
  | 'login_failed'
  | 'otp_sent'
  | 'otp_verified'
  | 'otp_failed'
  | 'session_created'
  | 'session_timeout'
  | 'session_terminated'
  | 'logout'
  | 'recaptcha_failed'
  | 'account_locked'
  | 'password_reset';

interface SecurityLogData {
  userId?: number;
  eventType: SecurityEventType;
  eventData?: any;
  ipAddress?: string;
  userAgent?: string;
  success?: boolean;
  errorMessage?: string;
}

/**
 * Log security event
 */
export async function logSecurityEvent(data: SecurityLogData): Promise<void> {
  try {
    const {
      userId = null,
      eventType,
      eventData = null,
      ipAddress = null,
      userAgent = null,
      success = true,
      errorMessage = null,
    } = data;

    await pool.execute(
      `INSERT INTO security_logs 
       (user_id, event_type, event_data, ip_address, user_agent, success, error_message) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        eventType,
        eventData ? JSON.stringify(eventData) : null,
        ipAddress,
        userAgent,
        success,
        errorMessage,
      ]
    );

    const icon = success ? '✅' : '❌';
    console.log(`${icon} Security log: ${eventType} - User: ${userId || 'N/A'}`);
  } catch (error: any) {
    console.error('❌ Error logging security event:', error);
  }
}

/**
 * Get security logs for a user
 */
export async function getUserSecurityLogs(
  userId: number,
  limit: number = 50
): Promise<any[]> {
  try {
    const [rows] = await pool.execute(
      `SELECT id, event_type, event_data, ip_address, success, created_at 
       FROM security_logs 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT ?`,
      [userId, limit]
    ) as any[];

    return rows;
  } catch (error: any) {
    console.error('❌ Error getting user security logs:', error);
    return [];
  }
}

/**
 * Get recent failed login attempts for a user
 */
export async function getRecentFailedAttempts(
  userId: number,
  minutes: number = 15
): Promise<number> {
  try {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) as count 
       FROM security_logs 
       WHERE user_id = ? 
       AND event_type IN ('login_failed', 'otp_failed') 
       AND success = FALSE 
       AND created_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [userId, minutes]
    ) as any[];

    return rows[0].count;
  } catch (error: any) {
    console.error('❌ Error getting failed attempts:', error);
    return 0;
  }
}
