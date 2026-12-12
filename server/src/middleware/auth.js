import jwt from 'jsonwebtoken';
import { db } from '../db/database.js';
import { sanitizeUser } from '../utils/constants.js';

const JWT_SECRET = process.env.JWT_SECRET || 'mmmut_attendance_fallback_secret';

export function signAuthToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '30d' }
  );
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
    if (!userRow) {
      return res.status(401).json({ error: 'Session expired or user no longer exists.' });
    }
    req.user = sanitizeUser(userRow);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
  }
}
