import Link from 'next/link';
import type { SiteSettings } from '@/lib/types';
import { Icon, socialIcon } from '../Icon';

export function Footer({ settings: s }: { settings: SiteSettings }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <ul className="footer-links">
            <li><Link href="/about">About</Link></li>
            <li><Link href="/lectures">Lectures</Link></li>
            <li><Link href="/articles">Insights</Link></li>
            <li><Link href="/contact">Contact</Link></li>
          </ul>
          <div className="socials">
            {s.socials.map((x) => <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer" aria-label={x.label}><Icon name={socialIcon(x.label)} /></a>)}
            {s.email && <a href={`mailto:${s.email}`} aria-label="Email"><Icon name="mail" /></a>}
          </div>
        </div>
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} {s.honorific} {s.fullName}. Educational content only — not a substitute for a medical consultation. <Link href="/disclaimer">Disclaimer</Link> · <Link href="/privacy">Privacy</Link></p>
        </div>
      </div>
    </footer>
  );
}
