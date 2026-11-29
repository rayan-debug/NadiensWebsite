import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { listQuestions } from '@/lib/content';
import { Icon } from '@/components/Icon';
import { StatusPill } from '@/components/admin/Pill';

export const metadata = { title: 'Q&A' };
type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function QuestionsAdmin({ searchParams }: Props) {
  await requireUser();
  const { status = 'all', q = '' } = await searchParams;
  let rows = await listQuestions({ status: 'any' });
  const n = (s: string) => rows.filter((r) => r.status === s).length;
  const total = rows.length;
  if (status !== 'all') rows = rows.filter((r) => r.status === status);
  if (q) rows = rows.filter((r) => (r.question + r.category + r.tags).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="adm-head">
        <div><h1>Questions &amp; answers</h1><p>A curated, doctor-written Q&amp;A. Visitors can browse and search, but cannot post.</p></div>
        <Link href="/admin/questions/new" className="adm-btn"><Icon name="info" /> New question</Link>
      </div>
      <div className="adm-panel">
        <form className="adm-filters">
          {[['all', `All ${total}`], ['published', `Live ${n('published')}`], ['draft', `Drafts ${n('draft')}`], ['archived', `Archived ${n('archived')}`]].map(([k, l]) => <a key={k} className="f" href={`?status=${k}`} aria-current={status === k}>{l}</a>)}
          <input type="search" name="q" defaultValue={q} placeholder="Search questions" aria-label="Search questions" />
          <input type="hidden" name="status" value={status} />
        </form>
        {rows.length === 0 ? <div className="empty"><b>No questions here</b><Link href="/admin/questions/new">Add one</Link></div> : (
          <div className="adm-table-wrap"><table className="adm-table">
            <thead><tr><th>Question</th><th>Category</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((x) => (
              <tr key={x.id}>
                <td className="title-cell"><Link href={`/admin/questions/${x.id}`}>{x.question}</Link></td>
                <td style={{ fontSize: 13.5 }}>{x.category || '—'}</td>
                <td><StatusPill status={x.status} /> {x.is_sample ? <span className="pill private">Sample</span> : null} {x.featured ? <span className="pill star">★</span> : null}</td>
                <td className="actions"><Link className="adm-btn ghost sm" href={`/admin/questions/${x.id}`}>Edit</Link></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
