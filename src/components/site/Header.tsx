'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const NAV = [
  { href: '/about', label: 'Profile' },
  { href: '/lectures', label: 'Lectures' },
  { href: '/articles', label: 'Articles' },
  { href: '/questions', label: 'Q&A' },
  { href: '/research', label: 'Academic' },
];

export function Header({ name, sub, monogram }: { name: string; sub: string; monogram: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  return (
    <>
      <header className="site-header" data-scrolled={scrolled || open}>
        <div className="container">
          <Link href="/" className="brand" aria-label={`${name} — home`}>
            <span className="brand-mark" aria-hidden="true">{monogram}</span>
            <span className="brand-text">
              <span className="brand-name">{name}</span>
              <span className="brand-sub">{sub}</span>
            </span>
          </Link>
          <nav className="nav" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? 'page' : undefined}>{n.label}</Link>
            ))}
            <Link href="/contact" className="btn btn-sm">Contact</Link>
          </nav>
          <button className="menu-toggle" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
            <span>{open ? 'Close' : 'Menu'}</span><span className="bars" aria-hidden="true" />
          </button>
        </div>
      </header>
      <nav id="mobile-nav" className="mobile-nav" data-open={open} aria-label="Mobile" aria-hidden={!open} inert={!open}>
        <Link href="/">Home</Link>
        {NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
        <Link href="/contact">Contact</Link>
        <p className="mobile-meta">{sub}</p>
      </nav>
    </>
  );
}
