import Link from 'next/link';
import type { Metadata } from 'next';
import {
  getSettings, getMediaMany, listArticles, listLectures, listQuestions, profileBySection, displayName,
} from '@/lib/content';
import { Img } from '@/components/Img';
import { Icon, socialIcon } from '@/components/Icon';
import { ArticleCard, LectureFeature } from '@/components/site/Cards';
import { JsonLd } from '@/components/site/JsonLd';
import { absoluteUrl, SITE_URL } from '@/lib/site';
import { stripHtml, truncate } from '@/lib/format';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const og = s.ogMediaId ? `/media/${s.ogMediaId}/w1600.webp` : '/og?title=' + encodeURIComponent(displayName(s));
  return {
    title: { absolute: s.seoTitle || displayName(s) },
    description: s.seoDescription,
    alternates: { canonical: '/' },
    openGraph: { type: 'profile', title: s.seoTitle || displayName(s), description: s.seoDescription, url: '/', images: [`/og?title=${encodeURIComponent(displayName(s))}&kicker=${encodeURIComponent(s.title)}`, og] },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function HomePage() {
  const s = await getSettings();
  const profile = await profileBySection();
  const lectures = await listLectures({ limit: 6 });
  const featuredLectures = (lectures.filter((l) => l.featured).length ? lectures.filter((l) => l.featured) : lectures).slice(0, 2);
  const articles = await listArticles({ limit: 3 });
  const questions = await listQuestions({ featured: true, limit: 4 });
  const media = await getMediaMany([
    s.heroMediaId, s.portraitMediaId, s.speakingMediaId, ...s.galleryMediaIds,
    ...featuredLectures.map((l) => l.cover_media_id), ...articles.map((a) => a.cover_media_id),
  ]);
  const name = displayName(s);
  const surname = s.fullName.split(' ').slice(-1)[0];
  const firstNames = s.fullName.split(' ').slice(0, -1).join(' ');

  const currentRole = profile.experience?.[0];
  const residency = profile.education?.find((e) => /residen/i.test(e.title)) ?? profile.education?.[0];
  const licenses = (profile.license ?? []).map((l) => l.organization || l.title);
  const languages = (profile.language ?? []).map((l) => l.title);
  const speaking = profile.speaking ?? [];
  const nextTalk = speaking[0];
  const instagram = s.socials.find((x) => /insta/i.test(x.label));

  const personLd = {
    '@context': 'https://schema.org',
    '@type': ['Person', 'Physician'],
    name,
    honorificPrefix: s.honorific,
    honorificSuffix: s.postNominals,
    jobTitle: s.title,
    description: s.intro,
    url: SITE_URL,
    image: s.portraitMediaId ? absoluteUrl(`/media/${s.portraitMediaId}/w960.webp`) : undefined,
    email: s.email ? `mailto:${s.email}` : undefined,
    medicalSpecialty: ['Obstetric', 'Gynecologic'],
    knowsLanguage: languages,
    worksFor: s.clinic ? { '@type': 'MedicalOrganization', name: s.clinic, address: s.location } : undefined,
    alumniOf: (profile.education ?? []).map((e) => ({ '@type': 'CollegeOrUniversity', name: e.organization })),
    sameAs: s.socials.map((x) => x.url).filter((u) => u.startsWith('https://') && !u.includes('wa.me')),
  };

  return (
    <>
      <JsonLd data={personLd} />

      {/* ------------------------------------------------------------ hero */}
      <section className="hero" aria-labelledby="hero-name">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow hero-kicker">{s.title}</p>
            <h1 id="hero-name" className="hero-name">
              <span className="honorific">{s.honorific}</span>
              {firstNames} <br />{surname}<span className="post">{s.postNominals}</span>
            </h1>
            <p className="hero-title">
              {s.specialty}
              {(s.clinic || s.location) && <span>{[s.clinic, s.location].filter(Boolean).join(' · ')}</span>}
            </p>
            {s.intro && <p className="hero-intro">{s.intro}</p>}
            <div className="hero-actions">
              <Link href="/lectures" className="btn">Lectures &amp; presentations <Icon name="arrow" /></Link>
              <Link href="/about" className="btn btn-ghost">Professional profile</Link>
            </div>
          </div>
          <div className="hero-media">
            <div className="hero-photo">
              <Img media={media.get(s.heroMediaId ?? 0) ?? media.get(s.portraitMediaId ?? 0)} alt={`${name}`} sizes="(min-width: 960px) 40vw, 100vw" priority className="loaded" />
            </div>
            <div className="hero-caption"><span>{s.location}</span><span>{s.postNominals ? `${s.honorific} ${surname}, ${s.postNominals}` : name}</span></div>
            {nextTalk && (
              <div className="hero-badge">
                <span className="eyebrow plain">International speaker</span>
                <p>{nextTalk.organization}{nextTalk.location ? `, ${nextTalk.location}` : ''}</p>
                <small>{nextTalk.period}</small>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ credentials strip */}
      <section className="container" aria-label="At a glance">
        <div className="credentials-strip">
          <ul>
            {currentRole && <li><span className="k">Practice</span><span className="v">{currentRole.organization}</span></li>}
            {residency && <li><span className="k">Residency</span><span className="v">{residency.organization.split(' and ')[0]}</span></li>}
            {licenses.length > 0 && <li><span className="k">Licensure</span><span className="v">{licenses.join(' · ')}</span></li>}
            {languages.length > 0 && <li><span className="k">Languages</span><span className="v">{languages.join(' · ')}</span></li>}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ philosophy */}
      {(s.philosophy.length > 0 || s.philosophyQuote) && (
        <section className="philosophy section" aria-labelledby="philosophy-title">
          <div className="container philosophy-grid">
            <div data-reveal>
              <p className="eyebrow" id="philosophy-title">Clinical philosophy</p>
              <ul className="philosophy-lines">
                {s.philosophy.map((line) => {
                  const m = /^(I\s+)(\w+)(.*)$/.exec(line);
                  return <li key={line}>{m ? <>{m[1]}<em>{m[2]}</em>{m[3]}</> : line}</li>;
                })}
              </ul>
            </div>
            {s.philosophyQuote && (
              <figure className="philosophy-quote" data-reveal style={{ ['--delay' as string]: '0.15s' }}>
                <blockquote>“{s.philosophyQuote}”</blockquote>
                {s.philosophySource && <figcaption>{s.philosophySource}</figcaption>}
              </figure>
            )}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ lectures */}
      {featuredLectures.length > 0 && (
        <section className="section" aria-labelledby="lectures-title">
          <div className="container">
            <div className="section-head split">
              <div>
                <p className="eyebrow">Lectures &amp; presentations</p>
                <h2 id="lectures-title" className="section-title" style={{ marginTop: '1.25rem' }}>Teaching from the <em>congress</em> stage</h2>
              </div>
              <div>
                <p className="section-lede">Every lecture lives here permanently — with its slides, an interactive version where one exists, and a presentation mode that opens full screen in a single click.</p>
                <p style={{ marginTop: '1.5rem' }}><Link href="/lectures" className="link-arrow">All lectures <Icon name="arrow" /></Link></p>
              </div>
            </div>
            {featuredLectures.map((l, i) => (
              <LectureFeature key={l.id} l={l} cover={media.get(l.cover_media_id ?? 0) ?? null} flip={i % 2 === 1} />
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ teaching focus */}
      {(profile.focus?.length ?? 0) > 0 && (
        <section className="section" style={{ background: 'var(--surface)' }} aria-labelledby="focus-title">
          <div className="container">
            <div className="section-head split">
              <div>
                <p className="eyebrow">Clinical teaching focus</p>
                <h2 id="focus-title" className="section-title" style={{ marginTop: '1.25rem' }}>Three disciplines, <em>one</em> patient</h2>
              </div>
              <p className="section-lede">She teaches physicians through congress lectures, hands-on workshops and case-based discussion — on patient selection, anatomy, procedural planning and complication management.</p>
            </div>
            <div className="focus-grid">
              {profile.focus!.map((f, i) => (
                <div className="focus-item" key={f.id} data-reveal style={{ ['--delay' as string]: `${i * 0.1}s` }}>
                  <h3>{f.title}</h3>
                  <p>{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ speaking */}
      {speaking.length > 0 && (
        <section className="section" aria-labelledby="speaking-title">
          <div className="container speaking">
            <div className="speaking-photo" data-reveal>
              <Img media={media.get(s.speakingMediaId ?? 0)} alt={`${name} at an international congress`} sizes="(min-width: 960px) 45vw, 100vw" />
            </div>
            <div data-reveal style={{ ['--delay' as string]: '0.1s' }}>
              <p className="eyebrow">International faculty</p>
              <h2 id="speaking-title" className="section-title" style={{ marginTop: '1.25rem' }}>On the <em>programme</em></h2>
              <ul className="engagements">
                {speaking.map((e) => (
                  <li key={e.id}>
                    <span className="when">{e.period}</span>
                    <div>
                      <h3>{[e.organization, e.location].filter(Boolean).join(' · ')}</h3>
                      {e.description && <p>{e.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
              <p style={{ marginTop: '2rem' }}><Link href="/contact" className="link-arrow">Invite Dr. {surname} to speak <Icon name="arrow" /></Link></p>
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ articles */}
      {articles.length > 0 && (
        <section className="section" style={{ background: 'var(--surface)' }} aria-labelledby="articles-title">
          <div className="container">
            <div className="section-head split">
              <div>
                <p className="eyebrow">Articles &amp; medical insights</p>
                <h2 id="articles-title" className="section-title" style={{ marginTop: '1.25rem' }}>Clear thinking, <em>written down</em></h2>
              </div>
              <div>
                <p className="section-lede">Explanations of anatomy, skin and treatment logic — written for curious patients and fellow clinicians alike.</p>
                <p style={{ marginTop: '1.5rem' }}><Link href="/articles" className="link-arrow">All articles <Icon name="arrow" /></Link></p>
              </div>
            </div>
            <div className="articles-lead">
              <ArticleCard a={articles[0]} cover={media.get(articles[0].cover_media_id ?? 0) ?? null} lead sizes="(min-width: 960px) 55vw, 100vw" />
              <div className="side">
                {articles.slice(1).map((a) => <ArticleCard key={a.id} a={a} cover={media.get(a.cover_media_id ?? 0) ?? null} sizes="(min-width: 960px) 160px, 100vw" />)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ career & education */}
      <section className="section" aria-labelledby="career-title">
        <div className="container">
          <div className="section-head split">
            <div>
              <p className="eyebrow">Career &amp; qualifications</p>
              <h2 id="career-title" className="section-title" style={{ marginTop: '1.25rem' }}>Trained in Beirut. <em>Practising</em> in the Gulf.</h2>
            </div>
            <p className="section-lede">From residency and laparoscopic surgery in Lebanon to specialist hospital practice and department leadership in Saudi Arabia.</p>
          </div>
          <div className="academic-grid">
            <div data-reveal>
              <h3 className="eyebrow plain" style={{ marginBottom: '1rem' }}>Clinical path</h3>
              <ol className="timeline">
                {(profile.experience ?? []).map((e) => (
                  <li key={e.id} className="timeline-item" style={{ gridTemplateColumns: '1fr' }}>
                    <span className="timeline-period" style={{ paddingTop: 0 }}>{e.period}</span>
                    <div>
                      <p className="timeline-title">{e.title}</p>
                      <p className="timeline-org">{e.organization}{e.location && <span className="loc"> · {e.location}</span>}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div data-reveal style={{ ['--delay' as string]: '0.1s' }}>
              <h3 className="eyebrow plain" style={{ marginBottom: '1rem' }}>Education &amp; certification</h3>
              {[...(profile.education ?? []), ...(profile.certification ?? [])].map((e) => (
                <div className="degree" key={e.id}>
                  <span className="yr">{e.period.replace(/^Completed\s+/i, '')}</span>
                  <h3>{e.title}</h3>
                  <p>{[e.organization, e.location].filter(Boolean).join(' · ')}</p>
                </div>
              ))}
              <p style={{ marginTop: '2rem' }}><Link href="/about" className="link-arrow">Full professional profile <Icon name="arrow" /></Link></p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Q&A */}
      {questions.length > 0 && (
        <section className="section" style={{ background: 'var(--surface)' }} aria-labelledby="qa-title">
          <div className="container qa-layout">
            <aside>
              <p className="eyebrow">Questions &amp; answers</p>
              <h2 id="qa-title" className="section-title" style={{ marginTop: '1.25rem', fontSize: 'var(--step-3)' }}>The questions patients <em>actually</em> ask</h2>
              <p style={{ marginTop: '1.25rem', color: 'var(--ink-2)' }}>Short, educational answers. They do not replace an individual consultation.</p>
              <p style={{ marginTop: '1.5rem' }}><Link href="/questions" className="link-arrow">Browse all questions <Icon name="arrow" /></Link></p>
            </aside>
            <div className="qa-list">
              {questions.map((q) => (
                <details className="qa-item" key={q.id}>
                  <summary>
                    <div><span className="qa-cat">{q.category}{q.is_sample ? ' · Sample' : ''}</span><h3>{q.question}</h3></div>
                    <span className="plus" aria-hidden="true" />
                  </summary>
                  <div className="qa-answer">
                    <p style={{ color: 'var(--ink-2)' }}>{truncate(stripHtml(q.answer_html), 260)}</p>
                    <Link href={`/questions/${q.slug}`} className="link-arrow" style={{ justifySelf: 'start' }}>Read the answer <Icon name="arrow" /></Link>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ social */}
      {s.galleryMediaIds.length > 0 && (
        <section className="section" aria-labelledby="social-title">
          <div className="container">
            <div className="social-band">
              <div>
                <p className="eyebrow">In practice</p>
                <h2 id="social-title" className="section-title" style={{ marginTop: '1.25rem' }}>Follow the work, <em>day to day</em></h2>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {s.socials.filter((x) => !/whats/i.test(x.label)).map((x) => (
                  <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><Icon name={socialIcon(x.label)} /> {x.label}</a>
                ))}
              </div>
            </div>
            <div className="gallery-strip">
              {s.galleryMediaIds.map((id, i) => (
                <a key={id} href={instagram?.url ?? '/about'} target={instagram ? '_blank' : undefined} rel="noopener noreferrer" data-reveal style={{ ['--delay' as string]: `${i * 0.08}s` }} aria-label={instagram ? `Open Instagram ${instagram.handle}` : 'Profile'}>
                  <Img media={media.get(id)} sizes="(min-width: 800px) 25vw, 50vw" />
                </a>
              ))}
            </div>
            {instagram && <p style={{ marginTop: '1.25rem', color: 'var(--muted)', fontSize: 'var(--step--1)' }}>{instagram.handle} on Instagram</p>}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------ CTA */}
      <section className="cta-band section-tight">
        <div className="container cta-inner">
          <h2>Congress faculty, workshops <em>&amp;</em> physician training.</h2>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link href="/contact" className="btn">Speaking inquiries <Icon name="arrow" /></Link>
            {s.email && <a href={`mailto:${s.email}`} className="btn btn-ghost"><Icon name="mail" /> Email</a>}
          </div>
        </div>
      </section>
    </>
  );
}
