import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { listArticles } from '@/lib/content';
import { Icon } from '@/components/Icon';
import { StatusPill } from '@/components/admin/Pill';
import { formatDate, relativeTime } from '@/lib/format';

export const metadata = { title: 'Articles' };
type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function ArticlesAdmin({ searchParams }: Props) {
  await requireUser();
  const { status = 'all', q = '' } = await searchParams;
  let rows = await listArticles({ status: 'any' });
  const n = (s: string) => rows.filter((r) => r.status === s).length;
  const total = rows.length;
  if (status !== 'all') rows = rows.filter((r) => r.status === status);
  if (q) rows = rows.filter((r) => (r.title + r.category + r.tags + r.excerpt).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="adm-head">
        <div><h1>Articles</h1><p>Medical articles, insights and educational writing.</p></div>
        <Link href="/admin/articles/new" className="adm-btn"><Icon name="file" /> Write an article</Link>
      </div>
      <div className="adm-panel">
        <form className="adm-filters">
          {[['all', `All ${total}`], ['published', `Live ${n('published')}`], ['draft', `Drafts ${n('draft')}`], ['archived', `Archived ${n('archived')}`]].map(([k, l]) => (
            <a key={k} className="f" href={`?status=${k}`} aria-current={status === k}>{l}</a>
          ))}
          <input type="search" name="q" defaultValue={q} placeholder="Search articles" aria-label="Search articles" />
          <input type="hidden" name="status" value={status} />
        </form>
        {rows.length === 0 ? <div className="empty"><b>No articles here</b><Link href="/admin/articles/new">Write one</Link></div> : (
          <div className="adm-table-wrap"><table className="adm-table">
            <thead><tr><th>Title</th><th>Category</th><th>Published</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id}>
                <td className="title-cell"><Link href={`/admin/articles/${a.id}`}>{a.title}</Link><small>{a.reading_minutes} min read · edited {relativeTime(a.updated_at)}{a.autosave ? ' · unsaved changes' : ''}</small></td>
                <td style={{ fontSize: 13.5 }}>{a.category || '—'}</td>
                <td style={{ fontSize: 13.5 }}>{a.published_at ? formatDate(a.published_at, 'short') : '—'}</td>
                <td><StatusPill status={a.status} /> {a.is_sample ? <span className="pill private">Sample</span> : null} {a.featured ? <span className="pill star">★</span> : null}</td>
                <td className="actions"><Link className="adm-btn ghost sm" href={`/admin/articles/${a.id}`}>Edit</Link></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
