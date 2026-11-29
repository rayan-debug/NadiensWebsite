import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { counts, hasContent, listLectures } from '@/lib/content';
import { ImportStarter } from '@/components/admin/ImportStarter';
import { db } from '@/lib/db';
import { Icon } from '@/components/Icon';
import { StatusPill } from '@/components/admin/Pill';
import { relativeTime } from '@/lib/format';

export const metadata = { title: 'Dashboard' };

export default async function Dashboard() {
  const user = await requireUser();
  const c = await counts();
  const conn = await db();
  const activity = await conn.all<{ id: number; action: string; entity: string; label: string; at: string; name: string | null }>('SELECT a.*, u.name FROM activity a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 10');
  const drafts = await conn.all<{ t: string; id: number; title: string; updated_at: string }>(`
    SELECT 'lectures' t, id, title, updated_at FROM lectures WHERE status = 'draft'
    UNION ALL SELECT 'articles', id, title, updated_at FROM articles WHERE status = 'draft'
    UNION ALL SELECT 'questions', id, question, updated_at FROM questions WHERE status = 'draft'
    UNION ALL SELECT 'research', id, title, updated_at FROM research WHERE status = 'draft'
    ORDER BY updated_at DESC LIMIT 8`);
  const samples = (await conn.one<{ n: number }>('SELECT (SELECT COUNT(*) FROM articles WHERE is_sample = 1) + (SELECT COUNT(*) FROM questions WHERE is_sample = 1) n'))?.n ?? 0;
  const since = new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
  const days = await conn.all<{ day: string; v: number }>('SELECT day, SUM(views) v FROM page_views WHERE day >= ? GROUP BY day ORDER BY day', [since]);
  const series: number[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    series.push(days.find((x) => x.day === d)?.v ?? 0);
  }
  const total30 = series.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...series);
  const top = await conn.all<{ path: string; v: number }>('SELECT path, SUM(views) v FROM page_views WHERE day >= ? GROUP BY path ORDER BY v DESC LIMIT 6', [since]);
  const lectures = (await listLectures({ status: 'any' })).filter((l) => l.status !== 'archived').slice(0, 5);
  const hour = new Date().getUTCHours() + 3; // Gulf time

  return (
    <>
      <div className="adm-head">
        <div>
          <h1>{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, {user.name.split(' ').slice(0, 2).join(' ')}</h1>
          <p>Here is everything on your website at a glance.</p>
        </div>
        <Link href="/" target="_blank" className="adm-btn ghost"><Icon name="external" /> View website</Link>
      </div>

      {!(await hasContent()) && <ImportStarter />}

      {samples > 0 && (
        <div className="adm-note" style={{ marginBottom: 18 }}>
          <b>{samples} sample items</b> (articles and Q&amp;A) were drafted from your lecture material to show the layout. Review, edit or delete them, then untick “Sample” so the public note disappears.
        </div>
      )}

      <div className="adm-stats">
        <Link href="/admin/lectures" className="adm-stat"><div className="k">Lectures</div><div className="v">{c.lectures}</div><div className="s">published</div></Link>
        <Link href="/admin/articles" className="adm-stat"><div className="k">Articles</div><div className="v">{c.articles}</div><div className="s">published</div></Link>
        <Link href="/admin/questions" className="adm-stat"><div className="k">Q&amp;A</div><div className="v">{c.questions}</div><div className="s">answers live</div></Link>
        <Link href="/admin/research" className="adm-stat"><div className="k">Research</div><div className="v">{c.research}</div><div className="s">entries</div></Link>
        <div className="adm-stat"><div className="k">Visits · 30 days</div><div className="v">{total30}</div><div className="s">page views</div></div>
      </div>

      <div className="adm-grid2">
        <div>
          <section className="adm-panel">
            <div className="adm-panel-head"><h2>Quick actions</h2></div>
            <div className="adm-panel-body adm-quick">
              <Link href="/admin/lectures/new"><Icon name="present" /> New lecture</Link>
              <Link href="/admin/articles/new"><Icon name="file" /> Write an article</Link>
              <Link href="/admin/questions/new"><Icon name="info" /> Answer a question</Link>
              <Link href="/admin/media"><Icon name="grid" /> Upload media</Link>
              <Link href="/admin/profile"><Icon name="link" /> Edit profile</Link>
              <Link href="/admin/research/new"><Icon name="search" /> Add publication</Link>
            </div>
          </section>

          <section className="adm-panel">
            <div className="adm-panel-head"><h2>Present a lecture</h2><p>Opens full screen — ready for the congress hall</p></div>
            <div className="adm-table-wrap">
              <table className="adm-table"><tbody>
                {lectures.map((l) => (
                  <tr key={l.id}>
                    <td className="title-cell"><Link href={`/admin/lectures/${l.id}`}>{l.title}</Link><small>{[l.event_name, l.event_date_label].filter(Boolean).join(' · ') || l.topic}</small></td>
                    <td><StatusPill status={l.status} /></td>
                    <td className="actions">
                      {(l.pdf_media_id || l.deck_url) ? <a className="adm-btn sm" href={`/present/${l.slug}${l.deck_url ? '?mode=deck' : ''}`} target="_blank" rel="noopener"><Icon name="present" /> Present</a> : <span className="help">Add slides</span>}
                    </td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          </section>

          <section className="adm-panel">
            <div className="adm-panel-head"><h2>Drafts</h2><p>{c.drafts} in progress</p></div>
            <div className="adm-panel-body">
              {drafts.length === 0 ? <p className="empty"><b>No drafts</b>Everything is published.</p> : (
                <ul className="activity">{drafts.map((d) => <li key={d.t + d.id}><Link href={`/admin/${d.t}/${d.id}`} style={{ color: 'inherit' }}>{d.title}</Link><small>{d.t.replace(/s$/, '')} · {relativeTime(d.updated_at)}</small></li>)}</ul>
              )}
            </div>
          </section>
        </div>

        <div>
          <section className="adm-panel">
            <div className="adm-panel-head"><h2>Visits</h2><p>Last 30 days · no cookies, no personal data</p></div>
            <div className="adm-panel-body">
              <div className="spark" aria-label={`${total30} page views in 30 days`}>{series.map((v, i) => <span key={i} style={{ height: `${(v / max) * 100}%` }} title={`${v}`} />)}</div>
              {top.length > 0 && <ul className="activity" style={{ marginTop: 14 }}>{top.map((t) => <li key={t.path}><span>{t.path}</span><small>{t.v}</small></li>)}</ul>}
            </div>
          </section>
          <section className="adm-panel">
            <div className="adm-panel-head"><h2>Recent activity</h2></div>
            <div className="adm-panel-body">
              {activity.length === 0 ? <p className="empty"><b>Nothing yet</b>Your edits will be listed here.</p> : (
                <ul className="activity">{activity.map((a) => <li key={a.id}><span><b style={{ fontWeight: 500 }}>{a.action[0].toUpperCase() + a.action.slice(1)}</b> {a.entity} · {a.label}</span><small>{relativeTime(a.at)}</small></li>)}</ul>
              )}
            </div>
          </section>
          {c.inquiries > 0 && <Link href="/admin/inquiries" className="adm-note info" style={{ display: 'block', marginTop: 18, textDecoration: 'none' }}>You have <b>{c.inquiries}</b> new inquir{c.inquiries === 1 ? 'y' : 'ies'} →</Link>}
        </div>
      </div>
    </>
  );
}
