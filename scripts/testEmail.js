/**
 * Test Email Configuration
 * Sends a test OTP email to verify Gmail SMTP setup
 */

require('dotenv').config();
const nodemailer = require('nodemailer');

async function testEmail() {
  try {
    console.log('📧 Testing Email Configuration...');
    console.log('');
    console.log('Configuration:');
    console.log(`  Host: ${process.env.EMAIL_HOST}`);
    console.log(`  Port: ${process.env.EMAIL_PORT}`);
    console.log(`  User: ${process.env.EMAIL_USER}`);
    console.log(`  From: ${process.env.EMAIL_FROM}`);
    console.log('');

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: parseInt(process.env.EMAIL_PORT),
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    // Verify connection
    console.log('🔍 Verifying SMTP connection...');
    await transporter.verify();
    console.log('✅ SMTP connection verified!');
    console.log('');

    // Send test email
    console.log('📤 Sending test email...');
    const testOTP = '123456';
    
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.EMAIL_USER, // Send to yourself for testing
      subject: '[TEST] AttendBox OTP Configuration Test',
      html: `
        <div style="font-family: Arial; padding: 20px; background: #f5f5f5;">
          <div style="background: white; padding: 30px; border-radius: 10px; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #1565c0;">✅ Email Configuration Test</h2>
            <p>This is a test email from your AttendBox system.</p>
            <div style="background: #e3f2fd; padding: 20px; border-radius: 5px; margin: 20px 0;">
              <p style="margin: 0; font-size: 14px; color: #666;">Test OTP Code:</p>
              <p style="margin: 10px 0 0 0; font-size: 32px; font-weight: bold; color: #1565c0; letter-spacing: 5px;">
                ${testOTP}
              </p>
            </div>
            <p><strong>If you received this email, your email configuration is working correctly!</strong></p>
            <p style="color: #666; font-size: 12px; margin-top: 30px;">
              This is an automated test from AttendBox IoT Security System
            </p>
          </div>
        </div>
      `,
    });

    console.log('✅ Test email sent successfully!');
    console.log(`   Message ID: ${info.messageId}`);
    console.log('');
    console.log('🎉 Email configuration is working!');
    console.log(`📬 Check your inbox: ${process.env.EMAIL_USER}`);

  } catch (error) {
    console.error('❌ Email test failed:', error.message);
    console.log('');
    console.log('Common issues:');
    console.log('  1. Check if Gmail App Password is correct');
    console.log('  2. Ensure 2-Step Verification is enabled on Gmail');
    console.log('  3. Verify EMAIL_USER and EMAIL_PASS in .env file');
    process.exit(1);
  }
}

// Run test
testEmail();
