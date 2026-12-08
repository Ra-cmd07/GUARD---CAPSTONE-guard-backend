"use strict";
/**
 * Secure Authentication Controller
 * Implements: reCAPTCHA, OTP, Session Management, Security Logging
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = login;
exports.verifyOTPAndLogin = verifyOTPAndLogin;
exports.resendOTPHandler = resendOTPHandler;
exports.logout = logout;
exports.validateSessionHandler = validateSessionHandler;
exports.pingSession = pingSession;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = __importDefault(require("../lib/db"));
const auth_1 = require("../lib/auth");
const recaptchaService_1 = require("../services/recaptchaService");
const otpService_1 = require("../services/otpService");
const sessionService_1 = require("../services/sessionService");
const securityLogService_1 = require("../services/securityLogService");
/**
 * Step 1: Initial Login - Verify credentials and reCAPTCHA, send OTP
 * POST /api/auth/login
 */
async function login(req, res) {
    const ipAddress = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';
    try {
        const { username, password, recaptchaToken } = req.body;
        console.log(`🔐 Login attempt: ${username} from ${ipAddress}`);
        // Validation
        if (!username || !password) {
            res.status(400).json({ error: 'Username and password are required' });
            return;
        }
        if (!recaptchaToken) {
            res.status(400).json({ error: 'reCAPTCHA verification required' });
            return;
        }
        // Step 1: Verify reCAPTCHA
        console.log('🔍 Verifying reCAPTCHA...');
        const recaptchaResult = await (0, recaptchaService_1.verifyRecaptcha)(recaptchaToken, ipAddress);
        if (!recaptchaResult.success) {
            await (0, securityLogService_1.logSecurityEvent)({
                eventType: 'recaptcha_failed',
                ipAddress,
                userAgent,
                success: false,
                errorMessage: recaptchaResult.message,
                eventData: { username, score: recaptchaResult.score },
            });
            res.status(400).json({
                error: 'reCAPTCHA verification failed. Please try again.',
                recaptchaScore: recaptchaResult.score
            });
            return;
        }
        console.log(`✅ reCAPTCHA passed (score: ${recaptchaResult.score})`);
        // Step 2: Look up user
        const [rows] = await db_1.default.execute(`SELECT u.id, u.username, u.password, u.email, u.is_active, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.username = ?`, [username]);
        const user = rows[0];
        if (!user) {
            await (0, securityLogService_1.logSecurityEvent)({
                eventType: 'login_failed',
                ipAddress,
                userAgent,
                success: false,
                errorMessage: 'User not found',
                eventData: { username },
            });
            res.status(401).json({ error: 'Invalid username or password' });
            return;
        }
        // Step 3: Check if account is active
        if (!user.is_active) {
            await (0, securityLogService_1.logSecurityEvent)({
                userId: user.id,
                eventType: 'login_failed',
                ipAddress,
                userAgent,
                success: false,
                errorMessage: 'Account deactivated',
                eventData: { username },
            });
            res.status(403).json({ error: 'Account is deactivated. Contact administrator.' });
            return;
        }
        // Step 4: Verify password
        const passwordMatch = await bcryptjs_1.default.compare(password, user.password);
        if (!passwordMatch) {
            await (0, securityLogService_1.logSecurityEvent)({
                userId: user.id,
                eventType: 'login_failed',
                ipAddress,
                userAgent,
                success: false,
                errorMessage: 'Invalid password',
                eventData: { username },
            });
            res.status(401).json({ error: 'Invalid username or password' });
            return;
        }
        console.log(`✅ Password verified for user: ${username}`);
        // Step 5: Check if user has email
        if (!user.email || user.email.trim() === '') {
            res.status(400).json({
                error: 'No email address on file. Please contact administrator to add your email before logging in.',
                requiresEmail: true
            });
            return;
        }
        // Step 6: Generate and send OTP
        console.log(`📧 Sending OTP to: ${user.email}`);
        const otpResult = await (0, otpService_1.createAndSendOTP)(user.id, user.email, 'login', username);
        if (!otpResult.success) {
            await (0, securityLogService_1.logSecurityEvent)({
                userId: user.id,
                eventType: 'otp_sent',
                ipAddress,
                userAgent,
                success: false,
                errorMessage: otpResult.message,
            });
            res.status(500).json({ error: otpResult.message });
            return;
        }
        // Log successful OTP send
        await (0, securityLogService_1.logSecurityEvent)({
            userId: user.id,
            eventType: 'otp_sent',
            ipAddress,
            userAgent,
            success: true,
            eventData: { email: user.email },
        });
        // Log initial login attempt
        await (0, securityLogService_1.logSecurityEvent)({
            userId: user.id,
            eventType: 'login_attempt',
            ipAddress,
            userAgent,
            success: true,
            eventData: { username, recaptchaScore: recaptchaResult.score },
        });
        console.log(`✅ OTP sent successfully to ${user.email}`);
        res.json({
            message: 'OTP sent to your email. Please verify to complete login.',
            requiresOTP: true,
            userId: user.id,
            email: user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3'), // Mask email
        });
    }
    catch (error) {
        console.error('❌ Login error:', error);
        await (0, securityLogService_1.logSecurityEvent)({
            eventType: 'login_failed',
            ipAddress,
            userAgent,
            success: false,
            errorMessage: error.message,
        });
        res.status(500).json({ error: 'Server error during login' });
    }
}
/**
 * Step 2: Verify OTP and Complete Login
 * POST /api/auth/verify-otp
 */
async function verifyOTPAndLogin(req, res) {
    const ipAddress = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';
    const deviceInfo = req.body.deviceInfo || userAgent;
    try {
        const { userId, otpCode } = req.body;
        console.log(`🔍 Verifying OTP for user ${userId}`);
        // Validation
        if (!userId || !otpCode) {
            res.status(400).json({ error: 'User ID and OTP code are required' });
            return;
        }
        // Verify OTP
        const otpResult = await (0, otpService_1.verifyOTP)(userId, otpCode);
        if (!otpResult.success) {
            await (0, securityLogService_1.logSecurityEvent)({
                userId,
                eventType: 'otp_failed',
                ipAddress,
                userAgent,
                success: false,
                errorMessage: otpResult.message,
            });
            res.status(401).json({ error: otpResult.message });
            return;
        }
        console.log(`✅ OTP verified for user ${userId}`);
        // Log OTP verification
        await (0, securityLogService_1.logSecurityEvent)({
            userId,
            eventType: 'otp_verified',
            ipAddress,
            userAgent,
            success: true,
        });
        // Fetch user details with role
        const [rows] = await db_1.default.execute(`SELECT u.id, u.username, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?`, [userId]);
        const user = rows[0];
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        const role = user.role;
        // Fetch role-specific profile
        let profile = null;
        let profileId;
        if (role === 'teacher') {
            const [tRows] = await db_1.default.execute('SELECT * FROM teachers WHERE user_id = ?', [user.id]);
            profile = tRows[0] || null;
            profileId = profile?.id;
        }
        else if (role === 'parent') {
            const [pRows] = await db_1.default.execute('SELECT * FROM parents WHERE user_id = ?', [user.id]);
            profile = pRows[0] || null;
            profileId = profile?.id;
        }
        else if (role === 'student') {
            const [sRows] = await db_1.default.execute('SELECT * FROM students WHERE user_id = ?', [user.id]);
            profile = sRows[0] || null;
            profileId = profile?.id;
        }
        // Create session (terminates any existing sessions - Single Session Enforcement)
        const sessionResult = await (0, sessionService_1.createSession)(user.id, deviceInfo, ipAddress, userAgent);
        if (!sessionResult.success) {
            res.status(500).json({ error: 'Failed to create session' });
            return;
        }
        // Log session creation
        await (0, securityLogService_1.logSecurityEvent)({
            userId: user.id,
            eventType: 'session_created',
            ipAddress,
            userAgent,
            success: true,
            eventData: { sessionToken: sessionResult.sessionToken?.substring(0, 10) + '...' },
        });
        // Generate JWT token
        const token = (0, auth_1.signToken)({ id: user.id, username: user.username, role, profileId });
        // Log successful login
        await (0, securityLogService_1.logSecurityEvent)({
            userId: user.id,
            eventType: 'login_success',
            ipAddress,
            userAgent,
            success: true,
            eventData: { username: user.username, role },
        });
        // Also log to old login_logs table for compatibility
        try {
            await db_1.default.execute(`INSERT INTO login_logs (user_id, username, role, ip_address, success)
         VALUES (?, ?, ?, ?, 1)`, [user.id, user.username, role, ipAddress]);
        }
        catch { /* non-fatal */ }
        console.log(`✅ Login successful for user: ${user.username}`);
        res.json({
            message: 'Login successful',
            token,
            sessionToken: sessionResult.sessionToken,
            user: {
                id: user.id,
                username: user.username,
                role,
                profileId,
                profile,
            },
        });
    }
    catch (error) {
        console.error('❌ OTP verification error:', error);
        await (0, securityLogService_1.logSecurityEvent)({
            userId: req.body.userId,
            eventType: 'otp_failed',
            ipAddress,
            userAgent,
            success: false,
            errorMessage: error.message,
        });
        res.status(500).json({ error: 'Server error during OTP verification' });
    }
}
/**
 * Resend OTP
 * POST /api/auth/resend-otp
 */
async function resendOTPHandler(req, res) {
    try {
        const { userId } = req.body;
        if (!userId) {
            res.status(400).json({ error: 'User ID is required' });
            return;
        }
        // Fetch user email
        const [rows] = await db_1.default.execute('SELECT username, email FROM users WHERE id = ?', [userId]);
        const user = rows[0];
        if (!user || !user.email) {
            res.status(404).json({ error: 'User not found or no email on file' });
            return;
        }
        const result = await (0, otpService_1.resendOTP)(userId, user.email, user.username);
        if (!result.success) {
            res.status(500).json({ error: result.message });
            return;
        }
        res.json({ message: result.message });
    }
    catch (error) {
        console.error('❌ Resend OTP error:', error);
        res.status(500).json({ error: 'Server error resending OTP' });
    }
}
/**
 * Logout - Terminate session
 * POST /api/auth/logout
 */
async function logout(req, res) {
    const ipAddress = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';
    try {
        const { sessionToken, userId } = req.body;
        if (sessionToken) {
            await (0, sessionService_1.terminateSession)(sessionToken);
        }
        if (userId) {
            await (0, securityLogService_1.logSecurityEvent)({
                userId,
                eventType: 'logout',
                ipAddress,
                userAgent,
                success: true,
            });
        }
        res.json({ message: 'Logged out successfully' });
    }
    catch (error) {
        console.error('❌ Logout error:', error);
        res.status(500).json({ error: 'Server error during logout' });
    }
}
/**
 * Validate Session - Check if session is still active
 * POST /api/auth/validate-session
 */
async function validateSessionHandler(req, res) {
    try {
        const { sessionToken } = req.body;
        if (!sessionToken) {
            res.status(400).json({ error: 'Session token is required', valid: false });
            return;
        }
        const result = await (0, sessionService_1.validateSession)(sessionToken);
        if (!result.valid) {
            res.status(401).json({
                error: result.message,
                valid: false,
                reason: result.message.includes('another device') ? 'logged_out_elsewhere' : 'expired'
            });
            return;
        }
        // Update session activity (extend expiration)
        await (0, sessionService_1.updateSessionActivity)(sessionToken);
        res.json({ valid: true, userId: result.userId });
    }
    catch (error) {
        console.error('❌ Session validation error:', error);
        res.status(500).json({ error: 'Server error validating session', valid: false });
    }
}
/**
 * Update Session Activity - Extend session timeout
 * POST /api/auth/ping-session
 */
async function pingSession(req, res) {
    try {
        const { sessionToken } = req.body;
        if (!sessionToken) {
            res.status(400).json({ error: 'Session token is required' });
            return;
        }
        const updated = await (0, sessionService_1.updateSessionActivity)(sessionToken);
        if (!updated) {
            res.status(404).json({ error: 'Session not found or expired' });
            return;
        }
        res.json({ message: 'Session activity updated' });
    }
    catch (error) {
        console.error('❌ Ping session error:', error);
        res.status(500).json({ error: 'Server error updating session' });
    }
}
