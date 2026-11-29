import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { mediaUsage } from '@/lib/media';
import { summarize, type MediaSummary } from '@/lib/media-summary';
import type { Media } from '@/lib/types';
import { MediaLibrary } from './MediaLibrary';

export const metadata = { title: 'Media library' };
type Props = { searchParams: Promise<{ kind?: string; q?: string }> };

export default async function MediaAdmin({ searchParams }: Props) {
  await requireUser();
  const { kind = 'all', q = '' } = await searchParams;
  const where: string[] = []; const args: unknown[] = [];
  if (kind !== 'all') { where.push('kind = ?'); args.push(kind); }
  if (q) { where.push('(title LIKE ? OR original_name LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  const rows = db().prepare(`SELECT * FROM media ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC`).all(...args) as Media[];
  const items = rows.map((m) => ({ ...(summarize(m) as MediaSummary), usage: mediaUsage(m.id) }));
  const totals = db().prepare('SELECT kind, COUNT(*) n, SUM(size) s FROM media GROUP BY kind').all() as { kind: string; n: number; s: number }[];
  return <MediaLibrary items={items} kind={kind} q={q} totals={totals} />;
}
