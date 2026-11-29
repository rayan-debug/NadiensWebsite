import { requireUser } from '@/lib/auth';
import { db, DATA_DIR } from '@/lib/db';
import { ConfirmButton } from '@/components/admin/ui';
import { deleteUser } from '../../actions';
import { AccountForms } from './AccountForms';
import { relativeTime } from '@/lib/format';

export const metadata = { title: 'Account & security' };

export default async function Account() {
  const user = await requireUser();
  const users = db().prepare('SELECT id, email, name, role, last_login_at FROM users ORDER BY id').all() as { id: number; email: string; name: string; role: string; last_login_at: string | null }[];
  const sessions = (db().prepare("SELECT COUNT(*) n FROM sessions WHERE user_id = ? AND expires_at > datetime('now')").get(user.id) as { n: number }).n;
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
          All content and uploads live in <code>{DATA_DIR}</code>. The server runs <code>npm run backup</code> on a schedule (see README) to make a consistent copy of the database and files.
        </div>
      </section>
    </>
  );
}
