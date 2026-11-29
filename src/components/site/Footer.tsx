import Link from 'next/link';
import type { SiteSettings } from '@/lib/types';
import { Icon, socialIcon } from '../Icon';

export function Footer({ settings: s }: { settings: SiteSettings }) {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div>
            <p className="footer-name">{s.honorific} <em>{s.fullName}</em></p>
            <p className="footer-tag">{s.title}{s.specialty ? ` · ${s.specialty}` : ''}{s.location ? `. ${s.location}.` : ''}</p>
          </div>
          <div className="footer-col">
            <h3>Explore</h3>
            <ul>
              <li><Link href="/about">Professional profile</Link></li>
              <li><Link href="/lectures">Lectures &amp; presentations</Link></li>
              <li><Link href="/articles">Articles &amp; insights</Link></li>
              <li><Link href="/questions">Questions &amp; answers</Link></li>
              <li><Link href="/research">Academic portfolio</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h3>Connect</h3>
            <ul>
              {s.socials.map((x) => (
                <li key={x.url}><a href={x.url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><Icon name={socialIcon(x.label)} width={15} height={15} />{x.label}</a></li>
              ))}
              {s.email && <li><a href={`mailto:${s.email}`}>Email</a></li>}
            </ul>
          </div>
          <div className="footer-col">
            <h3>Practice</h3>
            <ul>
              {s.clinic && <li>{s.clinicUrl ? <a href={s.clinicUrl} target="_blank" rel="noopener noreferrer">{s.clinic}</a> : s.clinic}</li>}
              {s.location && <li>{s.location}</li>}
              <li><Link href="/contact">Speaking &amp; congress inquiries</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p className="footer-disclaimer">{s.medicalDisclaimer} <Link href="/disclaimer">Read the full medical disclaimer</Link>.</p>
          <p>© {year} {s.honorific} {s.fullName} · <Link href="/privacy">Privacy</Link></p>
        </div>
      </div>
    </footer>
  );
}
