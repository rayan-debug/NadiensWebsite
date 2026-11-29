import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import type { Inquiry } from '@/lib/types';
import { relativeTime } from '@/lib/format';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteInquiry, setInquiryStatus } from '../../actions';

export const metadata = { title: 'Inquiries' };
type Props = { searchParams: Promise<{ status?: string }> };

export default async function Inquiries({ searchParams }: Props) {
  await requireUser();
  const { status = 'open' } = await searchParams;
  const rows = await (await db()).all<Inquiry>(`SELECT * FROM inquiries ${status === 'archived' ? "WHERE status = 'archived'" : "WHERE status <> 'archived'"} ORDER BY id DESC`);
  return (
    <>
      <div className="adm-head"><div><h1>Inquiries</h1><p>Speaking, training and collaboration requests from the contact page.</p></div></div>
      <div className="adm-panel">
        <div className="adm-filters"><a className="f" href="?status=open" aria-current={status !== 'archived'}>Inbox</a><a className="f" href="?status=archived" aria-current={status === 'archived'}>Archived</a></div>
        <div className="adm-panel-body" style={{ display: 'grid', gap: 12 }}>
          {rows.length === 0 && <div className="empty"><b>No messages</b>New inquiries will appear here.</div>}
          {rows.map((r) => (
            <article key={r.id} className="item-row" style={{ padding: 16, borderColor: r.status === 'new' ? 'var(--a-accent)' : undefined }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div><b style={{ fontWeight: 600 }}>{r.name}</b> · <a href={`mailto:${r.email}?subject=${encodeURIComponent('Re: ' + r.topic)}`}>{r.email}</a>{r.organization && <> · {r.organization}</>}<br /><span style={{ fontSize: 13, color: 'var(--a-muted)' }}>{r.topic}{r.event_date && ` · ${r.event_date}`} · {relativeTime(r.created_at)}</span></div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'start' }}>
                  {r.status === 'new' && <span className="pill draft">New</span>}
                  <a className="adm-btn sm" href={`mailto:${r.email}?subject=${encodeURIComponent('Re: ' + r.topic)}`}>Reply</a>
                  <form action={setInquiryStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={r.status === 'new' ? 'read' : r.status === 'archived' ? 'read' : 'archived'} /><button className="adm-btn ghost sm">{r.status === 'new' ? 'Mark read' : r.status === 'archived' ? 'Restore' : 'Archive'}</button></form>
                  <ConfirmButton action={deleteInquiry} fields={{ id: r.id }} label="Delete" title="Delete this message?" message="The message and the sender’s details will be permanently deleted." />
                </div>
              </div>
              <p style={{ marginTop: 10, whiteSpace: 'pre-wrap', fontSize: 14.5 }}>{r.message}</p>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
