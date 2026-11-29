import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { listResearch } from '@/lib/content';
import { RESEARCH_KINDS } from '@/lib/types';
import { Icon } from '@/components/Icon';
import { StatusPill } from '@/components/admin/Pill';

export const metadata = { title: 'Research & publications' };

export default async function ResearchAdmin() {
  await requireUser();
  const rows = await listResearch('any');
  return (
    <>
      <div className="adm-head">
        <div><h1>Research &amp; publications</h1><p>Publications, research projects, conferences, courses and CME. Degrees and certifications live in <Link href="/admin/profile">Profile</Link>.</p></div>
        <Link href="/admin/research/new" className="adm-btn"><Icon name="search" /> Add entry</Link>
      </div>
      <div className="adm-panel">
        {rows.length === 0 ? <div className="empty"><b>Nothing yet</b><Link href="/admin/research/new">Add your first publication</Link></div> : (
          <div className="adm-table-wrap"><table className="adm-table">
            <thead><tr><th>Title</th><th>Type</th><th>Date</th><th>Status</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="title-cell"><Link href={`/admin/research/${r.id}`}>{r.title}</Link><small>{r.venue}</small></td>
                <td style={{ fontSize: 13.5 }}>{RESEARCH_KINDS.find((k) => k.key === r.kind)?.label}</td>
                <td style={{ fontSize: 13.5 }}>{r.date_label || '—'}</td>
                <td><StatusPill status={r.status} /></td>
                <td className="actions"><Link className="adm-btn ghost sm" href={`/admin/research/${r.id}`}>Edit</Link></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
