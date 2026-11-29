import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteUser } from '../../actions';
import { AccountForms } from './AccountForms';
import { relativeTime } from '@/lib/format';

export const metadata = { title: 'Account & security' };

export default async function Account() {
  const user = await requireUser();
  const q = await db();
  const users = await q.all<{ id: number; email: string; name: string; role: string; last_login_at: string | null }>('SELECT id, email, name, role, last_login_at FROM users ORDER BY id');
  const sessions = (await q.one<{ n: number }>("SELECT COUNT(*) n FROM sessions WHERE user_id = ? AND expires_at > datetime('now')", [user.id]))?.n ?? 0;
  return (
    <>
      <div className="adm-head"><div><h1>Account &amp; security</h1><p>{user.name} · {user.email} · {user.role === 'owner' ? 'Owner' : 'Editor'} · {sessions} active session{sessions === 1 ? '' : 's'}</p></div></div>
      <AccountForms isOwner={user.role === 'owner'} />
      {user.role === 'owner' && (
        <section className="adm-panel">
          <div className="adm-panel-head"><h2>People with access</h2><p>Editors can manage content; only the owner manages accounts</p></div>
          <div className="adm-table-wrap"><table className="adm-table"><tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="title-cell"><b style={{ fontWeight: 500 }}>{u.name}</b><small>{u.email}</small></td>
                <td><span className="pill">{u.role}</span></td>
                <td style={{ fontSize: 13, color: 'var(--a-muted)' }}>{u.last_login_at ? `Last sign-in ${relativeTime(u.last_login_at)}` : 'Never signed in'}</td>
                <td className="actions">{u.role !== 'owner' && <ConfirmButton action={deleteUser} fields={{ id: u.id }} label="Remove" title="Remove this editor?" message={`${u.email} will lose access immediately.`} />}</td>
              </tr>
            ))}
          </tbody></table></div>
        </section>
      )}
      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Backups</h2></div>
        <div className="adm-panel-body" style={{ fontSize: 14, color: 'var(--a-ink-2)' }}>
          Content is stored in a Neon Postgres database, which keeps automatic point-in-time backups (restore from the Neon console). Photos, slides and videos are stored in Vercel Blob.
        </div>
      </section>
    </>
  );
}
