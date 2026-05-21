const nodemailer = require("nodemailer");

// We'll create a test account on the fly for development.
// In a real application, you'd use your actual SMTP credentials from .env.
let transporter;

async function initMailer() {
  if (transporter) return;

  try {
    const testAccount = await nodemailer.createTestAccount();
    
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: testAccount.user, // generated ethereal user
        pass: testAccount.pass, // generated ethereal password
      },
    });
    
    console.log(`✅ Mailer initialized with Ethereal Email (Test Account: ${testAccount.user})`);
  } catch (error) {
    console.error("Failed to initialize mailer:", error);
  }
}

// Ensure mailer is initialized when this module is imported
initMailer();

/**
 * Sends a password reset email
 * @param {string} to - The recipient's email address
 * @param {string} resetLink - The full URL containing the reset token
 */
async function sendPasswordResetEmail(to, resetLink) {
  if (!transporter) await initMailer();

  try {
    const info = await transporter.sendMail({
      from: '"Synith AI" <noreply@synith.ai>',
      to,
      subject: "Password Reset Request",
      text: `You requested a password reset. Click this link to reset your password: ${resetLink}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Reset Your Password</h2>
          <p>We received a request to reset your Synith AI password.</p>
          <p>Click the button below to choose a new password. This link will expire in 1 hour.</p>
          <a href="${resetLink}" style="display: inline-block; padding: 10px 20px; background-color: #e74c3c; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; margin-top: 15px;">
            Reset Password
          </a>
          <p style="margin-top: 20px; font-size: 12px; color: #888;">If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    console.log("-----------------------------------------");
    console.log(`✉️  Password reset email sent to ${to}`);
    console.log(`🔍 Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    console.log("-----------------------------------------");
    
    return true;
  } catch (error) {
    console.error("Error sending email:", error);
    return false;
  }
}

async function sendVerificationEmail(to, verifyLink) {
  if (!transporter) await initMailer();

  try {
    const info = await transporter.sendMail({
      from: '"Synith AI" <noreply@synith.ai>',
      to,
      subject: "Verify Your Email Address",
      text: `Welcome to Synith AI! Please verify your email by clicking this link: ${verifyLink}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Welcome to Synith AI!</h2>
          <p>We're excited to have you on board. Please verify your email address to get started.</p>
          <a href="${verifyLink}" style="display: inline-block; padding: 10px 20px; background-color: #2ed573; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; margin-top: 15px;">
            Verify Email
          </a>
          <p style="margin-top: 20px; font-size: 12px; color: #888;">If you didn't create an account, you can safely ignore this email.</p>
        </div>
      `,
    });

    console.log("-----------------------------------------");
    console.log(`✉️  Verification email sent to ${to}`);
    console.log(`🔍 Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    console.log("-----------------------------------------");
    
    return true;
  } catch (error) {
    console.error("Error sending verification email:", error);
    return false;
  }
}

module.exports = {
  sendPasswordResetEmail,
  sendVerificationEmail,
};
