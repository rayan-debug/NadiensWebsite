import type { Metadata } from 'next';
import Link from 'next/link';
import { getMedia, getSettings, profileBySection, displayName } from '@/lib/content';
import { PROFILE_SECTIONS } from '@/lib/types';
import { Img } from '@/components/Img';
import { Icon } from '@/components/Icon';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: 'Professional profile',
    description: `Biography, clinical experience, education, certifications and licensure of ${displayName(s)}, ${s.title}.`,
    alternates: { canonical: '/about' },
    openGraph: { title: `Professional profile — ${displayName(s)}`, images: [`/og?title=${encodeURIComponent('Professional profile')}&kicker=${encodeURIComponent(displayName(s))}`] },
  };
}

const TIMELINE = new Set(['experience', 'education', 'certification', 'speaking', 'training', 'membership', 'award']);

export default async function AboutPage() {
  const s = await getSettings();
  const profile = await profileBySection();
  const portrait = await getMedia(s.aboutMediaId ?? s.portraitMediaId);
  const sections = PROFILE_SECTIONS.filter((x) => (profile[x.key]?.length ?? 0) > 0);
  const residency = profile.education?.find((e) => /residen/i.test(e.title));
  const current = profile.experience?.[0];

  return (
    <>
      <header className="page-hero">
        <div className="container">
          <p className="eyebrow">Professional profile</p>
          <h1>{s.honorific} {s.fullName}<em>{s.postNominals ? `, ${s.postNominals}` : ''}</em></h1>
          <p className="lede">{s.title} · {s.specialty}</p>
        </div>
      </header>

      <section className="section">
        <div className="container about-intro">
          <figure className="portrait">
            <div className="frame"><Img media={portrait} alt={displayName(s)} sizes="(min-width: 960px) 35vw, 100vw" priority /></div>
            <figcaption>{[s.clinic, s.location].filter(Boolean).join(' · ')}</figcaption>
          </figure>
          <div>
            <p className="eyebrow plain">Biography</p>
            <div className="prose" style={{ marginTop: '1.5rem' }} dangerouslySetInnerHTML={{ __html: s.bioHtml || `<p>${s.intro}</p>` }} />
            <div className="facts">
              {current && <div className="fact"><div className="k">Current practice</div><div className="v">{current.organization}<small>{current.title}</small></div></div>}
              {residency && <div className="fact"><div className="k">Residency</div><div className="v">Obstetrics &amp; Gynecology<small>{residency.organization}</small></div></div>}
              {(profile.license?.length ?? 0) > 0 && <div className="fact"><div className="k">Licensure</div><div className="v">{profile.license!.map((l) => l.organization || l.title).join(' · ')}<small>{profile.license!.map((l) => l.title).join(' · ')}</small></div></div>}
              {(profile.language?.length ?? 0) > 0 && <div className="fact"><div className="k">Languages</div><div className="v">{profile.language!.map((l) => l.title).join(' · ')}<small>{profile.language!.map((l) => `${l.title} (${l.period.toLowerCase()})`).join(', ')}</small></div></div>}
            </div>
            <nav className="about-nav" aria-label="Profile sections">
              {sections.map((x) => <a key={x.key} href={`#${x.key}`} className="tag">{x.label}</a>)}
            </nav>
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--surface)' }}>
        <div className="container-narrow">
          {sections.map((sec) => {
            const items = profile[sec.key]!;
            return (
              <section key={sec.key} id={sec.key} className="profile-section" data-reveal>
                <h2>{sec.label} <span className="count">{String(items.length).padStart(2, '0')}</span></h2>
                {sec.key === 'language' || sec.key === 'license' ? (
                  <ul className="chip-list">{items.map((i) => <li key={i.id}>{i.title}{(i.period || i.organization) && <small>{i.period || i.organization}</small>}</li>)}</ul>
                ) : sec.key === 'focus' ? (
                  <div className="focus-grid" style={{ gridTemplateColumns: '1fr' }}>
                    {items.map((i) => <div key={i.id} className="focus-item" style={{ padding: '1.25rem 0', borderTop: '1px solid var(--line)', borderLeft: 0 }}><h3>{i.title}</h3><p>{i.description}</p></div>)}
                  </div>
                ) : TIMELINE.has(sec.key) ? (
                  <ol className="timeline">
                    {items.map((i) => (
                      <li key={i.id} className="timeline-item">
                        <span className="timeline-period">{i.period}</span>
                        <div>
                          <p className="timeline-title">{i.title}</p>
                          {(i.organization || i.location) && <p className="timeline-org">{i.organization}{i.location && <span className="loc">{i.organization ? ' · ' : ''}{i.location}</span>}</p>}
                          {i.description && <p className="timeline-desc">{i.description}</p>}
                          {i.url && <a className="link-arrow" style={{ marginTop: '0.75rem' }} href={i.url} target="_blank" rel="noopener noreferrer">Details <Icon name="external" /></a>}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </section>
            );
          })}
        </div>
      </section>

      <section className="cta-band section-tight">
        <div className="container cta-inner">
          <h2>See the <em>lectures</em> behind the profile.</h2>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link href="/lectures" className="btn">Lecture library <Icon name="arrow" /></Link>
            <Link href="/research" className="btn btn-ghost">Academic portfolio</Link>
          </div>
        </div>
      </section>
    </>
  );
}
