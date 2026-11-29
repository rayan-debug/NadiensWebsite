import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { counts, getSettings } from '@/lib/content';
import { SideNav } from '@/components/admin/SideNav';
import { FlashFromUrl, ToastProvider } from '@/components/admin/ui';
import { logout } from '../login/actions';

export default async function CmsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const s = await getSettings();
  const c = await counts();
  return (
    <ToastProvider>
      <FlashFromUrl />
      <div className="adm-shell">
        <aside className="adm-side">
          <Link href="/admin" className="adm-brand">
            <span className="m">{s.fullName.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
            <span><b>{s.honorific} {s.fullName.split(' ').slice(-1)[0]}</b><small>Content studio</small></span>
          </Link>
          <SideNav groups={[
            { label: 'Overview', items: [{ href: '/admin', label: 'Dashboard' }] },
            { label: 'Content', items: [
              { href: '/admin/lectures', label: 'Lectures' },
              { href: '/admin/articles', label: 'Articles' },
              { href: '/admin/questions', label: 'Q&A' },
              { href: '/admin/research', label: 'Research & publications' },
            ] },
            { label: 'Identity', items: [
              { href: '/admin/profile', label: 'Profile & site' },
              { href: '/admin/media', label: 'Media library' },
            ] },
            { label: 'Inbox', items: [{ href: '/admin/inquiries', label: 'Inquiries', badge: c.inquiries }] },
          ]} />
          <div className="adm-side-foot">
            <span>Signed in as {user.name}</span>
            <Link href="/" target="_blank">View website ↗</Link>
            <Link href="/admin/account">Account &amp; security</Link>
            <form action={logout}><button>Sign out</button></form>
          </div>
        </aside>
        <main className="adm-main">{children}</main>
      </div>
    </ToastProvider>
  );
}
