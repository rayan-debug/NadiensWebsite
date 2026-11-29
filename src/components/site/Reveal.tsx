'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { STATIC_EXPORT } from '@/lib/static';

/** Fades in [data-reveal] elements as they enter the viewport. Re-runs on navigation. */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-revealed)'));
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-revealed')); return; }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-revealed'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [pathname]);
  return null;
}

/** Counts a page view (aggregate only — no cookies, no personal data). */
export function PageView() {
  const pathname = usePathname();
  useEffect(() => {
    if (STATIC_EXPORT) return;
    const body = JSON.stringify({ path: pathname });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/pv', new Blob([body], { type: 'application/json' }));
    else fetch('/api/pv', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
  }, [pathname]);
  return null;
}
