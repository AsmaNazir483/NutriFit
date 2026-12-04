import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { query, pool } from '../db.js';
import { config } from '../config.js';
import { asyncHandler, HttpError } from '../middleware/http.js';
import { signToken } from '../middleware/auth.js';

const router = Router();

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);
const password = z.string().min(8, 'Password must be at least 8 characters.').max(128);

const signupSchema = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(100), email, password });
const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
const forgotSchema = z.object({ email });
const resetSchema = z.object({ token: z.string().min(10).max(200), password });

const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post('/signup', asyncHandler(async (req, res) => {
  const { name, email: mail, password: pw } = signupSchema.parse(req.body);
  const hash = await bcrypt.hash(pw, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT 1 FROM users WHERE lower(email) = $1', [mail]);
    if (exists.rowCount) throw new HttpError(409, 'An account with this email already exists.');
    const { rows } = await client.query('INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id', [mail, hash]);
    const userId = rows[0].id;
    await client.query('INSERT INTO profiles (user_id, name, email) VALUES ($1, $2, $3)', [userId, name, mail]);
    await client.query(
      `INSERT INTO settings (user_id, data) VALUES ($1, $2)`,
      [userId, JSON.stringify({ mealReminders: true, workoutReminders: true, weeklyReports: false, notifications: true, privateProfile: true, shareActivity: false, theme: 'Light' })],
    );
    await client.query('COMMIT');
    res.status(201).json({ token: signToken(userId), name, email: mail });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    // unique index race (two signups at once)
    if (err?.code === '23505') throw new HttpError(409, 'An account with this email already exists.');
    throw err;
  } finally {
    client.release();
  }
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email: mail, password: pw } = loginSchema.parse(req.body);
  const { rows } = await query(
    `SELECT u.id, u.password_hash, p.name FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE lower(u.email) = $1`,
    [mail],
  );
  const user = rows[0];
  const ok = await bcrypt.compare(pw, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Incorrect email or password.');
  res.json({ token: signToken(user.id), name: user.name || '', email: mail });
}));

router.post('/forgot-password', asyncHandler(async (req, res) => {
  const { email: mail } = forgotSchema.parse(req.body);
  const { rows } = await query('SELECT id FROM users WHERE lower(email) = $1', [mail]);
  if (rows[0]) {
    const token = crypto.randomBytes(32).toString('hex');
    await query(
      `INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')`,
      [sha256(token), rows[0].id],
    );
    const link = `${config.frontendUrls[0]}/reset-password?token=${token}`;
    // TODO: send this link by email (Resend, SendGrid, Nodemailer...). Until then it is printed here.
    console.log(`[password reset] ${mail}: ${link}`);
  }
  // Same answer whether or not the email exists, so nobody can probe which emails are registered.
  res.json({ success: true });
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const { token, password: pw } = resetSchema.parse(req.body);
  const hash = await bcrypt.hash(pw, 10);
  const { rows } = await query(
    `UPDATE password_resets SET used = true
     WHERE token_hash = $1 AND used = false AND expires_at > now()
     RETURNING user_id`,
    [sha256(token)],
  );
  if (!rows[0]) throw new HttpError(400, 'This reset link is invalid or has expired.');
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, rows[0].user_id]);
  res.json({ success: true });
}));

export default router;
