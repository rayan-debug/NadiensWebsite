import type { Metadata } from 'next';
import Link from 'next/link';
import { getMedia, getSettings, profileBySection, displayName } from '@/lib/content';
import type { ProfileItem } from '@/lib/types';
import { Img } from '@/components/Img';
import { Icon } from '@/components/Icon';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: 'About',
    description: `${displayName(s)} — ${s.title}. Experience, education, credentials and speaking.`,
    alternates: { canonical: '/about' },
    openGraph: { title: `About ${displayName(s)}`, images: [`/og?title=${encodeURIComponent(displayName(s))}&kicker=About`] },
  };
}

function Rows({ items }: { items: ProfileItem[] }) {
  return (
    <ul className="rows">
      {items.map((i) => (
        <li key={i.id}>
          <span className="r-title">{i.title}</span>
          {i.period && <span className="r-when">{i.period.replace(/^Completed\s+/i, '')}</span>}
          {(i.organization || i.location) && <span className="r-sub">{[i.organization, i.location].filter(Boolean).join(' · ')}</span>}
        </li>
      ))}
    </ul>
  );
}

function Card({ id, icon, title, children, wide }: { id: string; icon: string; title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <section id={id} className={`info-card${wide ? ' wide' : ''}`} data-reveal>
      <h2><span className="ic"><Icon name={icon} /></span>{title}</h2>
      {children}
    </section>
  );
}

export default async function AboutPage() {
  const s = await getSettings();
  const p = await profileBySection();
  const photo = await getMedia(s.aboutMediaId ?? s.portraitMediaId);
  const bio = (s.bioHtml || `<p>${s.intro}</p>`).match(/<p>.*?<\/p>/g) ?? [];
  const current = p.experience?.[0];
  const credentials = [...(p.certification ?? []), ...(p.license ?? [])];

  return (
    <>
      <section className="page-head">
        <div className="container about-top">
          <div className="about-photo rise"><Img media={photo} alt={displayName(s)} sizes="380px" priority /></div>
          <div className="rise" style={{ ['--delay' as string]: '0.1s' }}>
            <span className="kicker">About</span>
            <h1>{s.honorific} {s.fullName}{s.postNominals && <em>, {s.postNominals}</em>}</h1>
            <p className="lede">{s.title} · {s.specialty}</p>
            <div className="about-bio" style={{ marginTop: '1.75rem' }} dangerouslySetInnerHTML={{ __html: bio.slice(0, 2).join('') }} />
            <div className="facts">
              {current && <div className="fact"><span>Practice</span><strong>{current.organization}</strong></div>}
              {(p.license?.length ?? 0) > 0 && <div className="fact"><span>Licensed</span><strong>{p.license!.map((l) => l.organization || l.title).join(' · ')}</strong></div>}
              {(p.language?.length ?? 0) > 0 && <div className="fact"><span>Languages</span><strong>{p.language!.map((l) => l.title).join(' · ')}</strong></div>}
            </div>
          </div>
        </div>
      </section>

      <section className="section-sm" style={{ paddingTop: 0 }}>
        <div className="container info-grid">
          {(p.experience?.length ?? 0) > 0 && <Card id="experience" icon="briefcase" title="Experience"><Rows items={p.experience!} /></Card>}
          {(p.education?.length ?? 0) > 0 && <Card id="education" icon="grad" title="Education"><Rows items={p.education!} /></Card>}
          {credentials.length > 0 && <Card id="credentials" icon="award" title="Certification & licensure"><Rows items={credentials} /></Card>}
          {(p.speaking?.length ?? 0) > 0 && (
            <Card id="speaking" icon="mic" title="International speaking">
              <ul className="rows">
                {p.speaking!.map((i) => (
                  <li key={i.id}>
                    <span className="r-title">{[i.organization, i.location].filter(Boolean).join(' · ')}</span>
                    {i.period && <span className="r-when">{i.period}</span>}
                    {i.description && <span className="r-sub">{i.description}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {(p.focus?.length ?? 0) > 0 && (
            <Card id="focus" icon="drop" title="Clinical focus" wide>
              <div className="cards-3" style={{ gap: '1.5rem' }}>
                {p.focus!.map((f) => (
                  <div key={f.id}>
                    <p className="r-title" style={{ fontWeight: 500, marginBottom: '0.6rem' }}>{f.title}</p>
                    <p className="muted" style={{ fontSize: '0.9375rem' }}>{f.description}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
          {(p.training?.length ?? 0) > 0 && (
            <Card id="training" icon="book" title="Physician training" wide>
              {p.training!.map((t) => (
                <div key={t.id}>
                  <p className="muted" style={{ fontSize: '0.875rem', marginBottom: '0.75rem' }}>{t.title}{t.period ? ` · ${t.period}` : ''}</p>
                  <ul className="chips">{t.organization.split(/\s*·\s*/).filter(Boolean).map((o) => <li key={o}>{o}</li>)}</ul>
                </div>
              ))}
            </Card>
          )}
          {(p.membership?.length ?? 0) > 0 && <Card id="memberships" icon="award" title="Memberships"><Rows items={p.membership!} /></Card>}
          {(p.award?.length ?? 0) > 0 && <Card id="awards" icon="award" title="Awards"><Rows items={p.award!} /></Card>}
        </div>
      </section>

      <section className="section-sm">
        <div className="container">
          <div className="cta">
            <div><h2>See her <em>lectures</em></h2><p>Congress presentations, ready to view or present.</p></div>
            <div className="actions"><Link href="/lectures" className="btn btn-light">View lectures</Link><Link href="/contact" className="btn btn-outline">Contact</Link></div>
          </div>
        </div>
      </section>
    </>
  );
}
