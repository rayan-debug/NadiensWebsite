'use server';
import { headers } from 'next/headers';
import { z } from 'zod';
import { db } from '@/lib/db';
import { clientIp, isRateLimited, recordAttempt } from '@/lib/auth';
import { log } from '@/lib/log';

export interface InquiryState { ok?: boolean; message?: string; errors?: Record<string, string> }

const Schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(200),
  organization: z.string().trim().max(200).optional().default(''),
  topic: z.enum(['Speaking or congress invitation', 'Workshop or physician training', 'Media or interview', 'Professional collaboration', 'Other professional inquiry']),
  event_date: z.string().trim().max(80).optional().default(''),
  message: z.string().trim().min(20, 'Please add a little more detail (at least 20 characters).').max(4000),
  consent: z.literal('on', { message: 'Please confirm this is a professional inquiry.' }),
});

export async function submitInquiry(_: InquiryState, form: FormData): Promise<InquiryState> {
  if (form.get('website')) return { ok: true, message: 'Thank you — your message has been received.' }; // honeypot
  const ip = clientIp(await headers());
  const key = `inquiry:${ip}`;
  if (await isRateLimited(key, 5, 60)) return { ok: false, message: 'Too many messages from this connection. Please try again later or email directly.' };

  const parsed = Schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return { ok: false, errors, message: 'Please check the highlighted fields.' };
  }
  const d = parsed.data;
  await (await db()).run('INSERT INTO inquiries (name, email, organization, topic, event_date, message) VALUES (?, ?, ?, ?, ?, ?)',
    [d.name, d.email, d.organization, d.topic, d.event_date, d.message]);
  await recordAttempt(key);
  log.info('inquiry_received', { topic: d.topic });
  return { ok: true, message: 'Thank you — your message has been received. You will get a reply by email.' };
}
