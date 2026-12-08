"use strict";
/**
 * Session Service
 * Handles session management, single active session enforcement, session timeout
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateSessionToken = generateSessionToken;
exports.createSession = createSession;
exports.validateSession = validateSession;
exports.updateSessionActivity = updateSessionActivity;
exports.terminateSession = terminateSession;
exports.terminateAllUserSessions = terminateAllUserSessions;
exports.getUserActiveSessions = getUserActiveSessions;
exports.cleanupExpiredSessions = cleanupExpiredSessions;
const db_1 = __importDefault(require("../lib/db"));
const crypto_1 = __importDefault(require("crypto"));
const SESSION_TIMEOUT_MINUTES = parseInt(process.env.SESSION_TIMEOUT_MINUTES || '30');
/**
 * Generate unique session token
 */
function generateSessionToken() {
    return crypto_1.default.randomBytes(32).toString('hex');
}
/**
 * Create new session for user
 * Automatically terminates any existing active sessions (single session enforcement)
 */
async function createSession(userId, deviceInfo, ipAddress, userAgent) {
    try {
        console.log(`🔐 Creating new session for user ${userId}`);
        // Step 1: Terminate all existing active sessions for this user (Single Session Enforcement)
        const [existingSessions] = await db_1.default.execute('SELECT COUNT(*) as count FROM sessions WHERE user_id = ? AND is_active = TRUE AND expires_at > NOW()', [userId]);
        const sessionCount = existingSessions[0]?.count || 0;
        if (sessionCount > 0) {
            console.log(`⚠️ User ${userId} has ${sessionCount} active session(s). Terminating...`);
            await db_1.default.execute('UPDATE sessions SET is_active = FALSE WHERE user_id = ? AND is_active = TRUE', [userId]);
            console.log(`✅ Terminated ${sessionCount} existing session(s)`);
        }
        // Step 2: Generate new session token
        const sessionToken = generateSessionToken();
        const expiresAt = new Date(Date.now() + SESSION_TIMEOUT_MINUTES * 60 * 1000);
        const expiresAtStr = expiresAt.toISOString().slice(0, 19).replace('T', ' ');
        // Step 3: Create new session
        const [result] = await db_1.default.execute(`INSERT INTO sessions (user_id, session_token, device_info, ip_address, user_agent, expires_at) 
       VALUES (?, ?, ?, ?, ?, ?)`, [userId, sessionToken, deviceInfo || null, ipAddress || null, userAgent || null, expiresAtStr]);
        console.log(`✅ New session created for user ${userId}, expires at ${expiresAt.toISOString()}`);
        return {
            success: true,
            sessionToken,
            message: 'Session created successfully',
        };
    }
    catch (error) {
        console.error('❌ Error creating session:', error);
        return {
            success: false,
            message: 'Failed to create session',
        };
    }
}
/**
 * Validate session token
 */
async function validateSession(sessionToken) {
    try {
        const [rows] = await db_1.default.execute(`SELECT user_id, expires_at, is_active 
       FROM sessions 
       WHERE session_token = ? 
       LIMIT 1`, [sessionToken]);
        if (rows.length === 0) {
            return {
                valid: false,
                message: 'Session not found',
            };
        }
        const session = rows[0];
        // Check if session is active
        if (!session.is_active) {
            return {
                valid: false,
                message: 'Session has been terminated (logged in from another device)',
            };
        }
        // Check if session has expired
        if (new Date(session.expires_at) < new Date()) {
            // Mark session as inactive
            await db_1.default.execute('UPDATE sessions SET is_active = FALSE WHERE session_token = ?', [sessionToken]);
            return {
                valid: false,
                message: 'Session has expired due to inactivity',
            };
        }
        return {
            valid: true,
            userId: session.user_id,
            message: 'Session is valid',
        };
    }
    catch (error) {
        console.error('❌ Error validating session:', error);
        return {
            valid: false,
            message: 'Failed to validate session',
        };
    }
}
/**
 * Update session activity (extend expiration)
 */
async function updateSessionActivity(sessionToken) {
    try {
        const newExpiresAt = new Date(Date.now() + SESSION_TIMEOUT_MINUTES * 60 * 1000);
        const expiresAtStr = newExpiresAt.toISOString().slice(0, 19).replace('T', ' ');
        await db_1.default.execute(`UPDATE sessions 
       SET last_activity = NOW(), expires_at = ? 
       WHERE session_token = ? AND is_active = TRUE`, [expiresAtStr, sessionToken]);
        return true;
    }
    catch (error) {
        console.error('❌ Error updating session activity:', error);
        return false;
    }
}
/**
 * Terminate session (logout)
 */
async function terminateSession(sessionToken) {
    try {
        const [result] = await db_1.default.execute('UPDATE sessions SET is_active = FALSE WHERE session_token = ?', [sessionToken]);
        if (result.affectedRows === 0) {
            return {
                success: false,
                message: 'Session not found',
            };
        }
        console.log(`✅ Session terminated: ${sessionToken.substring(0, 10)}...`);
        return {
            success: true,
            message: 'Session terminated successfully',
        };
    }
    catch (error) {
        console.error('❌ Error terminating session:', error);
        return {
            success: false,
            message: 'Failed to terminate session',
        };
    }
}
/**
 * Terminate all sessions for a user
 */
async function terminateAllUserSessions(userId) {
    try {
        const [result] = await db_1.default.execute('UPDATE sessions SET is_active = FALSE WHERE user_id = ? AND is_active = TRUE', [userId]);
        console.log(`✅ Terminated ${result.affectedRows} session(s) for user ${userId}`);
        return {
            success: true,
            message: `Terminated ${result.affectedRows} session(s)`,
            count: result.affectedRows,
        };
    }
    catch (error) {
        console.error('❌ Error terminating user sessions:', error);
        return {
            success: false,
            message: 'Failed to terminate sessions',
            count: 0,
        };
    }
}
/**
 * Get active sessions for a user
 */
async function getUserActiveSessions(userId) {
    try {
        const [rows] = await db_1.default.execute(`SELECT id, device_info, ip_address, created_at, last_activity, expires_at 
       FROM sessions 
       WHERE user_id = ? AND is_active = TRUE AND expires_at > NOW() 
       ORDER BY created_at DESC`, [userId]);
        return rows;
    }
    catch (error) {
        console.error('❌ Error getting user sessions:', error);
        return [];
    }
}
/**
 * Clean up expired sessions
 */
async function cleanupExpiredSessions() {
    try {
        const [result] = await db_1.default.execute('DELETE FROM sessions WHERE expires_at < NOW() OR is_active = FALSE');
        console.log(`🧹 Cleaned up ${result.affectedRows} expired/inactive sessions`);
    }
    catch (error) {
        console.error('❌ Error cleaning up sessions:', error);
    }
}
