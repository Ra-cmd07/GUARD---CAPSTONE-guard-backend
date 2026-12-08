"use strict";
/**
 * Email Service for OTP Delivery
 * Uses Nodemailer with Gmail SMTP
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendOTPEmail = sendOTPEmail;
exports.sendEmail = sendEmail;
exports.verifyEmailConfig = verifyEmailConfig;
const nodemailer_1 = __importDefault(require("nodemailer"));
// Create reusable transporter
const transporter = nodemailer_1.default.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: false, // true for 465, false for other ports
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});
/**
 * Send OTP email to user
 */
async function sendOTPEmail(email, otpCode, userName) {
    try {
        console.log(`📧 Sending OTP to: ${email}`);
        const mailOptions = {
            from: process.env.EMAIL_FROM || `AttendBox <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'Your AttendBox Login OTP Code',
            text: `Your OTP code is: ${otpCode}\n\nThis code will expire in 5 minutes.\nDo not share this code with anyone.\n\n- AttendBox Security`,
            html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #1565c0 0%, #0d47a1 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f5f5f5; padding: 30px; border-radius: 0 0 10px 10px; }
            .otp-box { background: white; border: 2px dashed #1565c0; border-radius: 10px; padding: 20px; text-align: center; margin: 20px 0; }
            .otp-code { font-size: 32px; font-weight: bold; color: #1565c0; letter-spacing: 5px; font-family: 'Courier New', monospace; }
            .warning { background: #fff3e0; border-left: 4px solid #ff9800; padding: 15px; margin: 20px 0; border-radius: 5px; }
            .footer { text-align: center; color: #666; font-size: 12px; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0;">🔐 AttendBox</h1>
              <p style="margin: 10px 0 0 0;">Secure Login Verification</p>
            </div>
            <div class="content">
              ${userName ? `<p>Hello <strong>${userName}</strong>,</p>` : '<p>Hello,</p>'}
              <p>You are attempting to log in to your AttendBox account. Please use the following One-Time Password (OTP) to complete your login:</p>
              
              <div class="otp-box">
                <p style="margin: 0 0 10px 0; font-size: 14px; color: #666;">Your OTP Code</p>
                <div class="otp-code">${otpCode}</div>
                <p style="margin: 10px 0 0 0; font-size: 12px; color: #999;">Valid for 5 minutes</p>
              </div>

              <div class="warning">
                <strong>⚠️ Security Notice:</strong>
                <ul style="margin: 10px 0 0 0; padding-left: 20px;">
                  <li>This code will expire in <strong>5 minutes</strong></li>
                  <li>Never share this code with anyone</li>
                  <li>AttendBox staff will never ask for your OTP</li>
                  <li>If you didn't request this code, please ignore this email</li>
                </ul>
              </div>

              <p>If you have any questions or concerns, please contact your system administrator.</p>
              
              <div class="footer">
                <p>This is an automated message from AttendBox Security System</p>
                <p>&copy; ${new Date().getFullYear()} AttendBox. All rights reserved.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `,
        };
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ OTP email sent successfully: ${info.messageId}`);
        return true;
    }
    catch (error) {
        console.error('❌ Error sending OTP email:', error);
        return false;
    }
}
/**
 * Send generic email
 */
async function sendEmail(options) {
    try {
        console.log(`📧 Sending email to: ${options.to}`);
        const mailOptions = {
            from: process.env.EMAIL_FROM || `AttendBox <${process.env.EMAIL_USER}>`,
            to: options.to,
            subject: options.subject,
            text: options.text,
            html: options.html,
        };
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent successfully: ${info.messageId}`);
        return true;
    }
    catch (error) {
        console.error('❌ Error sending email:', error);
        return false;
    }
}
/**
 * Verify email configuration
 */
async function verifyEmailConfig() {
    try {
        await transporter.verify();
        console.log('✅ Email configuration is valid');
        return true;
    }
    catch (error) {
        console.error('❌ Email configuration error:', error);
        return false;
    }
}
