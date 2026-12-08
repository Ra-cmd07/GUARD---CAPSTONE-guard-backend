/**
 * Test Email Configuration
 * Sends a test OTP email to verify Resend setup
 */

require('dotenv').config();
const { Resend } = require('resend');

async function testEmail() {
  try {
    console.log('📧 Testing Resend Email Configuration...');
    console.log('');
    console.log('Configuration:');
    console.log(`  API Key: ${process.env.RESEND_API_KEY ? process.env.RESEND_API_KEY.substring(0, 10) + '...' : 'NOT SET'}`);
    console.log(`  From: ${process.env.EMAIL_FROM}`);
    console.log('');

    if (!process.env.RESEND_API_KEY) {
      console.error('❌ RESEND_API_KEY not configured in .env');
      process.exit(1);
    }

    // Create Resend instance
    const resend = new Resend(process.env.RESEND_API_KEY);

    // Send test email
    console.log('📤 Sending test email...');
    const testOTP = '123456';
    
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || 'AttendBox <onboarding@resend.dev>',
      to: ['cabalitrae6@gmail.com'], // Send to your email for testing
      subject: '[TEST] AttendBox OTP Configuration Test',
      html: `
        <div style="font-family: Arial; padding: 20px; background: #f5f5f5;">
          <div style="background: white; padding: 30px; border-radius: 10px; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #1565c0;">✅ Email Configuration Test</h2>
            <p>This is a test email from your AttendBox system using Resend API.</p>
            <div style="background: #e3f2fd; padding: 20px; border-radius: 5px; margin: 20px 0;">
              <p style="margin: 0; font-size: 14px; color: #666;">Test OTP Code:</p>
              <p style="margin: 10px 0 0 0; font-size: 32px; font-weight: bold; color: #1565c0; letter-spacing: 5px;">
                ${testOTP}
              </p>
            </div>
            <p><strong>If you received this email, your Resend configuration is working correctly!</strong></p>
            <p style="color: #666; font-size: 12px; margin-top: 30px;">
              This is an automated test from AttendBox IoT Security System
            </p>
          </div>
        </div>
      `,
    });

    if (error) {
      console.error('❌ Test email failed:', error);
      process.exit(1);
    }

    console.log('✅ Test email sent successfully!');
    console.log(`   Email ID: ${data.id}`);
    console.log('');
    console.log('🎉 Resend configuration is working!');
    console.log(`📬 Check your inbox: cabalitrae6@gmail.com`);

  } catch (error) {
    console.error('❌ Email test failed:', error.message);
    console.log('');
    console.log('Common issues:');
    console.log('  1. Check if RESEND_API_KEY is correct in .env file');
    console.log('  2. Verify API key is active in Resend dashboard');
    console.log('  3. Check if you have remaining email quota');
    process.exit(1);
  }
}

// Run test
testEmail();
