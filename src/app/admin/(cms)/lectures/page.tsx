import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { getMediaMany, listLectures } from '@/lib/content';
import { Icon } from '@/components/Icon';
import { StatusPill } from '@/components/admin/Pill';
import { formatDate } from '@/lib/format';

export const metadata = { title: 'Lectures' };
type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function LecturesAdmin({ searchParams }: Props) {
  await requireUser();
  const { status = 'all', q = '' } = await searchParams;
  let rows = listLectures({ status: 'any' });
  const n = (s: string) => rows.filter((r) => r.status === s).length;
  const total = rows.length;
  if (status !== 'all') rows = rows.filter((r) => r.status === status);
  if (q) rows = rows.filter((r) => (r.title + r.event_name + r.tags + r.topic).toLowerCase().includes(q.toLowerCase()));
  const media = getMediaMany(rows.map((r) => r.cover_media_id));
  return (
    <>
      <div className="adm-head">
        <div><h1>Lectures</h1><p>Your lecture library — slides, interactive decks, recordings and presentation mode.</p></div>
        <Link href="/admin/lectures/new" className="adm-btn"><Icon name="present" /> New lecture</Link>
      </div>
      <div className="adm-panel">
        <form className="adm-filters">
          {[['all', `All ${total}`], ['published', `Live ${n('published')}`], ['draft', `Drafts ${n('draft')}`], ['archived', `Archived ${n('archived')}`]].map(([k, l]) => (
            <a key={k} className="f" href={`?status=${k}${q ? `&q=${encodeURIComponent(q)}` : ''}`} aria-current={status === k}>{l}</a>
          ))}
          <input type="search" name="q" defaultValue={q} placeholder="Search lectures" aria-label="Search lectures" />
          <input type="hidden" name="status" value={status} />
        </form>
        {rows.length === 0 ? <div className="empty"><b>No lectures here</b><Link href="/admin/lectures/new">Create your first lecture</Link></div> : (
          <div className="adm-table-wrap"><table className="adm-table">
            <thead><tr><th style={{ width: 80 }}></th><th>Lecture</th><th>Event</th><th>Files</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {rows.map((l) => {
                const m = media.get(l.cover_media_id ?? 0);
                const v = m ? (JSON.parse(m.variants) as number[])[0] : null;
                return (
                  <tr key={l.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <td>{m && v ? <img className="thumb" src={`/media/${m.id}/w${v}.webp?v=${m.version}`} alt="" /> : <span className="thumb" />}</td>
                    <td className="title-cell"><Link href={`/admin/lectures/${l.id}`}>{l.title}</Link><small>{l.subtitle || l.topic}</small></td>
                    <td style={{ fontSize: 13.5 }}>{l.event_name || '—'}<br /><span className="help" style={{ fontSize: 12.5, color: 'var(--a-muted)' }}>{l.event_date_label || formatDate(l.event_date)}</span></td>
                    <td style={{ fontSize: 12.5, color: 'var(--a-ink-2)' }}>{[l.pdf_media_id && 'PDF', l.pptx_media_id && 'PPTX', l.deck_url && 'Interactive', (l.video_url || l.video_media_id) && 'Video'].filter(Boolean).join(' · ') || '—'}</td>
                    <td><StatusPill status={l.status} /> {l.featured ? <span className="pill star">★ Featured</span> : null}</td>
                    <td className="actions">
                      {(l.pdf_media_id || l.deck_url) && <a className="adm-btn ghost sm" href={`/present/${l.slug}${l.deck_url ? '?mode=deck' : ''}`} target="_blank" rel="noopener" title="Present"><Icon name="present" /></a>}{' '}
                      <Link className="adm-btn ghost sm" href={`/admin/lectures/${l.id}`}>Edit</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
