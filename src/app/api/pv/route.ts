import { db } from '@/lib/db';

/**
 * Privacy-friendly page-view counter: one row per day and path, no cookies,
 * no IP addresses, no personal data.
 */
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;

export async function POST(req: Request) {
  if (BOT.test(req.headers.get('user-agent') ?? '')) return new Response(null, { status: 204 });
  let p = '';
  try { p = String((await req.json()).path ?? ''); } catch { return new Response(null, { status: 204 }); }
  if (!p.startsWith('/') || p.startsWith('/admin') || p.length > 200) return new Response(null, { status: 204 });
  const day = new Date().toISOString().slice(0, 10);
  db().prepare('INSERT INTO page_views (day, path, views) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET views = views + 1')
    .run(day, p.split('?')[0]);
  return new Response(null, { status: 204 });
}
