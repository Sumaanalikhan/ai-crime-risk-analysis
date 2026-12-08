const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { OAuth2Client } = require('google-auth-library');
const nodemailer = require('nodemailer');
const User = require('../models/User');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Rate limiter to prevent brute-force & email spam
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please try again in 15 minutes.' },
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

function signToken(user) {
  return jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function formatUser(user) {
  return { id: user._id, name: user.name, email: user.email, avatar: user.avatar || null };
}

function createMailTransporter() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// 1. REGISTER
router.post('/register', authLimiter, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!name || name.length < 2) {
      return res.status(400).json({ message: 'Please enter your full name (at least 2 characters).' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!PASSWORD_REGEX.test(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashedPassword });

    const token = signToken(user);
    res.status(201).json({ token, user: formatUser(user) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Server error during registration.' });
  }
});

// 2. LOGIN
router.post('/login', authLimiter, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ message: 'Valid email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid email or password.' });
    }
    if (!user.password) {
      return res.status(400).json({
        message: 'This account uses Google Sign-In. Please click "Continue with Google" below.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error during login.' });
  }
});

// 3. GOOGLE OAUTH LOGIN / SIGNUP
router.post('/google', authLimiter, async (req, res) => {
  try {
    const credential = String(req.body?.credential || '');
    if (!credential) {
      return res.status(400).json({ message: 'Missing Google credential token.' });
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({ message: 'Google Sign-In is not configured on the server.' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email_verified) {
      return res.status(401).json({ message: 'Google account email is not verified.' });
    }

    const email = payload.email.toLowerCase();
    const googleId = payload.sub;
    const name = payload.name || email.split('@')[0];
    const avatar = payload.picture || null;

    let user = await User.findOne({ $or: [{ googleId }, { email }] });
    if (!user) {
      user = await User.create({ name, email, googleId, avatar });
    } else {
      let updated = false;
      if (!user.googleId) {
        user.googleId = googleId;
        updated = true;
      }
      if (!user.avatar && avatar) {
        user.avatar = avatar;
        updated = true;
      }
      if (updated) await user.save();
    }

    const token = signToken(user);
    res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error('Google Auth error:', err);
    res.status(401).json({ message: 'Google authentication failed. Please try again.' });
  }
});

// 4. FORGOT PASSWORD (SENDS REAL EMAIL)
router.post('/forgot-password', authLimiter, async (req, res) => {
  const genericReply = {
    message: 'If an account is registered with that email, a password reset link has been sent.',
  };

  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.json(genericReply);
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000; // 15 minutes
    await user.save();

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',')[0].replace(/\/+$/, '');
    const resetUrl = `${frontendUrl}/reset-password/${rawToken}`;

    const transporter = createMailTransporter();
    if (!transporter) {
      console.warn(`[DEV SMTP NOT CONFIGURED] Password reset link for ${email}: ${resetUrl}`);
      return res.status(503).json({
        message: 'Email service is not configured yet (missing SMTP_USER / SMTP_PASS on server).',
      });
    }

    await transporter.sendMail({
      from: `"CrimeGuard Security" <${process.env.SMTP_USER}>`,
      to: user.email,
      subject: 'Reset Your CrimeGuard Password (Valid for 15 Minutes)',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #0F172A; color: #F1F5F9; padding: 32px; border-radius: 16px;">
          <h2 style="color: #F97316; margin-top: 0;">CrimeGuard Password Reset</h2>
          <p>Hi ${user.name},</p>
          <p>We received a request to reset your password. Click the button below within <strong>15 minutes</strong> to choose a new password:</p>
          <p style="margin: 28px 0;">
            <a href="${resetUrl}" style="background: #F97316; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; display: inline-block;">
              Reset Password
            </a>
          </p>
          <p style="font-size: 12px; color: #94A3B8;">If you didn't request this, you can safely ignore this email—your password will remain unchanged.</p>
        </div>
      `,
    });

    res.json(genericReply);
  } catch (err) {
    console.error('Forgot Password error:', err);
    res.status(500).json({ message: 'Unable to send reset email right now. Please try again later.' });
  }
});

// 5. RESET PASSWORD (VERIFIES TOKEN & SETS NEW HASHED PASSWORD)
router.post('/reset-password/:token', authLimiter, async (req, res) => {
  try {
    const rawToken = String(req.params?.token || '');
    const password = String(req.body?.password || '');

    if (!rawToken || !PASSWORD_REGEX.test(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Reset link is invalid or has expired. Please request a new one.' });
    }

    user.password = await bcrypt.hash(password, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    const token = signToken(user);
    res.json({ message: 'Password updated successfully.', token, user: formatUser(user) });
  } catch (err) {
    console.error('Reset Password error:', err);
    res.status(500).json({ message: 'Server error while resetting password.' });
  }
});

module.exports = router;