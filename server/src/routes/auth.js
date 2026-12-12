import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/database.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import {
  DEPARTMENTS,
  SECTIONS,
  LAB_BATCHES,
  TUTORIAL_BATCHES,
  sanitizeUser,
} from '../utils/constants.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'mmmut_attendance_fallback_secret';

function validateSignupInput(body) {
  const errors = {};
  const fullName = (body.full_name || '').trim();
  const mobile = (body.mobile || '').trim();
  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  const confirmPassword = body.confirm_password ?? body.confirmPassword ?? '';
  const department = body.department || '';
  const section = body.section || '';
  const labBatch = body.lab_batch || '';
  const tutorialBatch = body.tutorial_batch || '';

  if (fullName.length < 2) errors.full_name = 'Full name must be at least 2 characters.';
  if (!/^\d{10}$/.test(mobile)) errors.mobile = 'Mobile number must be exactly 10 digits.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Please enter a valid email address.';
  if (password.length < 6) errors.password = 'Password must be at least 6 characters.';
  if (password !== confirmPassword) errors.confirm_password = 'Passwords do not match.';
  if (!DEPARTMENTS.includes(department)) errors.department = 'Please select a valid department.';
  if (!SECTIONS.includes(section)) errors.section = 'Please select section A or B.';
  if (!LAB_BATCHES.includes(labBatch)) errors.lab_batch = 'Please select lab batch P1 or P2.';
  if (!TUTORIAL_BATCHES.includes(tutorialBatch)) errors.tutorial_batch = 'Please select tutorial batch T1 or T2.';

  return {
    errors,
    clean: {
      fullName,
      mobile,
      email,
      password,
      department,
      section,
      labBatch,
      tutorialBatch,
    },
  };
}

router.post('/signup', async (req, res) => {
  try {
    const { errors, clean } = validateSignupInput(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: Object.values(errors)[0], errors });
    }

    const existingMobile = db.prepare('SELECT id FROM users WHERE mobile = ?').get(clean.mobile);
    if (existingMobile) {
      return res.status(409).json({
        error: 'This mobile number is already registered.',
        errors: { mobile: 'This mobile number is already registered.' },
      });
    }

    const existingEmail = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(clean.email);
    if (existingEmail) {
      return res.status(409).json({
        error: 'This email address is already registered.',
        errors: { email: 'This email address is already registered.' },
      });
    }

    const passwordHash = await bcrypt.hash(clean.password, 10);

    const result = db
      .prepare(`
        INSERT INTO users (
          full_name, mobile, email, password_hash,
          department, section, lab_batch, tutorial_batch
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        clean.fullName,
        clean.mobile,
        clean.email,
        passwordHash,
        clean.department,
        clean.section,
        clean.labBatch,
        clean.tutorialBatch
      );

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const user = sanitizeUser(userRow);
    const token = signAuthToken(user);

    return res.status(201).json({ token, user });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Unable to create account. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const identifier = (req.body.identifier || '').trim();
    const password = req.body.password || '';

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Please enter your mobile/email and password.' });
    }

    const isMobile = /^\d{10}$/.test(identifier);
    const userRow = isMobile
      ? db.prepare('SELECT * FROM users WHERE mobile = ?').get(identifier)
      : db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(identifier.toLowerCase());

    if (!userRow) {
      return res.status(401).json({ error: 'Invalid credentials. Please check your details.' });
    }

    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials. Please check your password.' });
    }

    const user = sanitizeUser(userRow);
    const token = signAuthToken(user);
    return res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

router.post('/forgot-password/verify', (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const mobile = (req.body.mobile || '').trim();

    if (!email || !/^\d{10}$/.test(mobile)) {
      return res.status(400).json({ error: 'Please enter your registered email and 10-digit mobile number.' });
    }

    const userRow = db
      .prepare('SELECT id, full_name, email FROM users WHERE lower(email) = ? AND mobile = ?')
      .get(email, mobile);

    if (!userRow) {
      return res.status(404).json({ error: 'No account matched that email and mobile number.' });
    }

    const resetToken = jwt.sign(
      { sub: userRow.id, purpose: 'password_reset' },
      JWT_SECRET,
      { expiresIn: '10m' }
    );

    return res.json({
      resetToken,
      fullName: userRow.full_name,
      message: 'Identity verified. Set your new password below.',
    });
  } catch (err) {
    console.error('Forgot password verify error:', err);
    return res.status(500).json({ error: 'Unable to verify account right now.' });
  }
});

router.post('/forgot-password/reset', async (req, res) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body;
    if (!resetToken) {
      return res.status(400).json({ error: 'Reset token is missing. Please restart verification.' });
    }
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    let payload;
    try {
      payload = jwt.verify(resetToken, JWT_SECRET);
    } catch {
      return res.status(400).json({ error: 'Reset session expired. Please verify again.' });
    }

    if (payload.purpose !== 'password_reset') {
      return res.status(400).json({ error: 'Invalid reset token.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?")
      .run(passwordHash, payload.sub);

    return res.json({ message: 'Password reset successfully! You can now log in.' });
  } catch (err) {
    console.error('Forgot password reset error:', err);
    return res.status(500).json({ error: 'Could not reset password.' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req, res) => {
  try {
    const fullName = (req.body.full_name ?? req.user.full_name).trim();
    const department = req.body.department ?? req.user.department;
    const section = req.body.section ?? req.user.section;
    const labBatch = req.body.lab_batch ?? req.user.lab_batch;
    const tutorialBatch = req.body.tutorial_batch ?? req.user.tutorial_batch;
    const reminderEnabled =
      req.body.reminder_enabled !== undefined
        ? req.body.reminder_enabled ? 1 : 0
        : req.user.reminder_enabled ? 1 : 0;
    const reminderTime = req.body.reminder_time ?? req.user.reminder_time ?? '17:00';

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (!DEPARTMENTS.includes(department)) {
      return res.status(400).json({ error: 'Invalid department.' });
    }
    if (!SECTIONS.includes(section)) {
      return res.status(400).json({ error: 'Invalid section.' });
    }
    if (!LAB_BATCHES.includes(labBatch)) {
      return res.status(400).json({ error: 'Invalid lab batch.' });
    }
    if (!TUTORIAL_BATCHES.includes(tutorialBatch)) {
      return res.status(400).json({ error: 'Invalid tutorial batch.' });
    }

    db.prepare(`
      UPDATE users
      SET full_name = ?, department = ?, section = ?, lab_batch = ?, tutorial_batch = ?,
          reminder_enabled = ?, reminder_time = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(fullName, department, section, labBatch, tutorialBatch, reminderEnabled, reminderTime, req.user.id);

    const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    return res.json({ user: sanitizeUser(updatedRow), message: 'Profile updated successfully.' });
  } catch (err) {
    console.error('Update profile error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

router.put('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Please fill in current and new passwords.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New passwords do not match.' });
    }

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    const valid = await bcrypt.compare(currentPassword, userRow.password_hash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?")
      .run(passwordHash, req.user.id);

    return res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: 'Failed to change password.' });
  }
});

export default router;
