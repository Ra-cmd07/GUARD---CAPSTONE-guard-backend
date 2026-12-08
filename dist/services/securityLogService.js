"use strict";
/**
 * Security Logging Service
 * Logs all security-related events for audit trail
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logSecurityEvent = logSecurityEvent;
exports.getUserSecurityLogs = getUserSecurityLogs;
exports.getRecentFailedAttempts = getRecentFailedAttempts;
const db_1 = __importDefault(require("../lib/db"));
/**
 * Log security event
 */
async function logSecurityEvent(data) {
    try {
        const { userId = null, eventType, eventData = null, ipAddress = null, userAgent = null, success = true, errorMessage = null, } = data;
        await db_1.default.execute(`INSERT INTO security_logs 
       (user_id, event_type, event_data, ip_address, user_agent, success, error_message) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`, [
            userId,
            eventType,
            eventData ? JSON.stringify(eventData) : null,
            ipAddress,
            userAgent,
            success,
            errorMessage,
        ]);
        const icon = success ? '✅' : '❌';
        console.log(`${icon} Security log: ${eventType} - User: ${userId || 'N/A'}`);
    }
    catch (error) {
        console.error('❌ Error logging security event:', error);
    }
}
/**
 * Get security logs for a user
 */
async function getUserSecurityLogs(userId, limit = 50) {
    try {
        const [rows] = await db_1.default.execute(`SELECT id, event_type, event_data, ip_address, success, created_at 
       FROM security_logs 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT ?`, [userId, limit]);
        return rows;
    }
    catch (error) {
        console.error('❌ Error getting user security logs:', error);
        return [];
    }
}
/**
 * Get recent failed login attempts for a user
 */
async function getRecentFailedAttempts(userId, minutes = 15) {
    try {
        const [rows] = await db_1.default.execute(`SELECT COUNT(*) as count 
       FROM security_logs 
       WHERE user_id = ? 
       AND event_type IN ('login_failed', 'otp_failed') 
       AND success = FALSE 
       AND created_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`, [userId, minutes]);
        return rows[0].count;
    }
    catch (error) {
        console.error('❌ Error getting failed attempts:', error);
        return 0;
    }
}
