import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { summarize } from '@/lib/media-summary';
import type { Media } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!userFromToken((await cookies()).get(SESSION_COOKIE)?.value)) return Response.json({ error: 'Unauthorised' }, { status: 401 });
  const url = new URL(req.url);
  const kind = url.searchParams.get('kind');
  const q = url.searchParams.get('q')?.trim();
  const where: string[] = [];
  const args: unknown[] = [];
  if (kind && kind !== 'any') { where.push(`kind IN (${kind.split(',').map(() => '?').join(',')})`); args.push(...kind.split(',')); }
  if (q) { where.push('(title LIKE ? OR original_name LIKE ? OR alt LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const rows = db().prepare(`SELECT * FROM media ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 200`).all(...args) as Media[];
  return Response.json({ items: rows.map(summarize) });
}
