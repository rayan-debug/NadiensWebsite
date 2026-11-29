'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { clientIp, clearAttempts, createSession, destroySession, ensureOwner, isRateLimited, recordAttempt, verifyPassword } from '@/lib/auth';
import { log } from '@/lib/log';

export async function login(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  const password = String(form.get('password') ?? '').slice(0, 200);
  const ip = clientIp(await headers());
  const keys = [`login:ip:${ip}`, `login:email:${email}`];
  if (await isRateLimited(keys[0], 10, 15) || await isRateLimited(keys[1], 5, 15)) {
    return { error: 'Too many attempts. Please wait 15 minutes and try again.' };
  }
  // First sign-in after the admin settings were added: create the owner account now.
  await ensureOwner().catch(() => false);
  const user = await (await db()).one<{ id: number; password_hash: string }>('SELECT id, password_hash FROM users WHERE email = ?', [email]);
  // Always run a hash comparison so response time does not reveal whether the email exists.
  const ok = await verifyPassword(password, user?.password_hash ?? 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==');
  if (!user || !ok) {
    await Promise.all(keys.map(recordAttempt));
    log.warn('login_failed', { ip });
    return { error: 'That email and password do not match.' };
  }
  await Promise.all(keys.map(clearAttempts));
  await createSession(user.id);
  log.info('login_ok', { userId: user.id });
  const next = String(form.get('next') ?? '');
  redirect(next.startsWith('/admin') ? next : '/admin');
}

export async function logout() {
  await destroySession();
  redirect('/admin/login');
}
