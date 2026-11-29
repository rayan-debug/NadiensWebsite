import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { summarize } from '@/lib/media-summary';
import type { Media } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await userFromToken((await cookies()).get(SESSION_COOKIE)?.value))) return Response.json({ error: 'Unauthorised' }, { status: 401 });
  const url = new URL(req.url);
  const kind = url.searchParams.get('kind');
  const q = url.searchParams.get('q')?.trim();
  const where: string[] = [];
  const args: unknown[] = [];
  if (kind && kind !== 'any') { const ks = kind.split(','); where.push(`kind IN (${ks.map(() => '?').join(',')})`); args.push(...ks); }
  if (q) { where.push('(title ILIKE ? OR original_name ILIKE ? OR alt ILIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const rows = await (await db()).all<Media>(`SELECT * FROM media ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 200`, args);
  return Response.json({ items: rows.map(summarize) });
}
