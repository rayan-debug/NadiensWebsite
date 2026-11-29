'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function SideNav({ groups }: { groups: { label: string; items: { href: string; label: string; badge?: number }[] }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));
  return (
    <>
      {groups.map((g) => (
        <div key={g.label} style={{ display: 'contents' }}>
          <span className="adm-nav-label">{g.label}</span>
          {g.items.map((i) => (
            <Link key={i.href} href={i.href} className="nav" aria-current={active(i.href) ? 'page' : undefined}>
              <span>{i.label}</span>{i.badge ? <span className="badge">{i.badge}</span> : null}
            </Link>
          ))}
        </div>
      ))}
    </>
  );
}
