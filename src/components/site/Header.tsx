'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV = [
  { href: '/about', label: 'About', match: ['/about'] },
  { href: '/lectures', label: 'Lectures', match: ['/lectures'] },
  { href: '/articles', label: 'Insights', match: ['/articles', '/questions'] },
];

export function Header({ name, monogram }: { name: string; monogram: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  const active = (m: string[]) => m.some((x) => pathname === x || pathname.startsWith(x + '/'));
  return (
    <>
      <header className="site-header" data-scrolled={scrolled || open}>
        <div className="container">
          <Link href="/" className="brand" aria-label={`${name} — home`}>
            <span className="brand-mark" aria-hidden="true">{monogram}</span>
            <span className="brand-name">{name}</span>
          </Link>
          <nav className="nav" aria-label="Main">
            {NAV.map((n) => <Link key={n.href} href={n.href} aria-current={active(n.match) ? 'page' : undefined}>{n.label}</Link>)}
            <Link href="/contact" className="btn btn-sm">Contact</Link>
          </nav>
          <button className="menu-toggle" aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((o) => !o)}><span /></button>
        </div>
      </header>
      <nav id="mobile-nav" className="mobile-nav" data-open={open} aria-label="Mobile" inert={!open}>
        <Link href="/">Home</Link>
        {NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
        <Link href="/contact" className="btn">Contact</Link>
      </nav>
    </>
  );
}
