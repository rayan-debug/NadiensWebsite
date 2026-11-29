import 'server-only';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;

export const SESSION_COOKIE = 'nk_session';
const SESSION_DAYS = 14;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: 'owner' | 'editor';
}

/* ------------------------------------------------------------ passwords */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, 64, SCRYPT);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, saltB64, keyB64] = stored.split('$');
  if (algo !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = await scrypt(password.normalize('NFKC'), Buffer.from(saltB64, 'base64'), expected.length, SCRYPT);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < 12) return 'Use at least 12 characters.';
  if (pw.length > 200) return 'That password is too long.';
  if (!/[a-zA-Z]/.test(pw) || !/[0-9\W_]/.test(pw)) return 'Mix letters with numbers or symbols.';
  return null;
}

/* ------------------------------------------------------------ sessions */

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export async function createSession(userId: number) {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  const h = await headers();
  const q = await db();
  await q.run(
    "INSERT INTO sessions (id, user_id, expires_at, ip, user_agent) VALUES (?, ?, (now() at time zone 'utc') + make_interval(days => ?), ?, ?)",
    [sha256(token), userId, SESSION_DAYS, clientIp(h), (h.get('user-agent') ?? '').slice(0, 300)],
  );
  await q.run("UPDATE users SET last_login_at = datetime('now') WHERE id = ?", [userId]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await (await db()).run('DELETE FROM sessions WHERE id = ?', [sha256(token)]);
  jar.delete(SESSION_COOKIE);
}

/** Reads the current user from the session cookie. Returns null when signed out. */
export async function getUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return userFromToken(token);
}

export async function userFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const row = await (await db()).one<SessionUser>(
    `SELECT u.id, u.email, u.name, u.role FROM sessions s
     JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > datetime('now')`,
    [sha256(token)],
  );
  return row ? { id: row.id, email: row.email, name: row.name, role: row.role } : null;
}

/** Use at the top of every admin page and server action. */
export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect('/admin/login');
  return u;
}

export async function requireOwner(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role !== 'owner') throw new Error('Only the site owner can do this.');
  return u;
}

/* ------------------------------------------------------------ rate limiting */

export function clientIp(h: Headers): string {
  return (h.get('x-forwarded-for')?.split(',')[0] ?? h.get('x-real-ip') ?? 'local').trim().slice(0, 64);
}

/** Returns true when `key` has hit `max` attempts in the last `minutes`. */
export async function isRateLimited(key: string, max: number, minutes: number): Promise<boolean> {
  const r = await (await db()).one<{ n: number }>(
    "SELECT COUNT(*) n FROM login_attempts WHERE key = ? AND at > (now() at time zone 'utc') - make_interval(mins => ?)",
    [key, minutes],
  );
  return (r?.n ?? 0) >= max;
}

export async function recordAttempt(key: string) {
  const q = await db();
  await q.run('INSERT INTO login_attempts (key) VALUES (?)', [key]);
  await q.run("DELETE FROM login_attempts WHERE at < (now() at time zone 'utc') - interval '1 day'");
}

export async function clearAttempts(key: string) {
  await (await db()).run('DELETE FROM login_attempts WHERE key = ?', [key]);
}

/** Signs the user out everywhere except the current browser (used after a password change). */
export async function revokeOtherSessions(userId: number) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? '';
  await (await db()).run('DELETE FROM sessions WHERE user_id = ? AND id <> ?', [userId, sha256(token)]);
}

/** Creates the owner account from ADMIN_EMAIL / ADMIN_PASSWORD if no account exists yet. */
export async function ensureOwner() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const q = await db();
  const has = await q.one('SELECT 1 FROM users LIMIT 1');
  if (has || !email || !password) return false;
  await q.run("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'owner') ON CONFLICT (email) DO NOTHING",
    [email, process.env.ADMIN_NAME || 'Site owner', await hashPassword(password)]);
  return true;
}
