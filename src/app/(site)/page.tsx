import Link from 'next/link';
import type { Metadata } from 'next';
import { getSettings, getMediaMany, listLectures, profileBySection, displayName } from '@/lib/content';
import { Img } from '@/components/Img';
import { Icon, socialIcon } from '@/components/Icon';
import { LectureCard } from '@/components/site/Cards';
import { JsonLd } from '@/components/site/JsonLd';
import { absoluteUrl, SITE_URL } from '@/lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const og = `/og?title=${encodeURIComponent(displayName(s))}&kicker=${encodeURIComponent(s.title)}`;
  return {
    title: { absolute: s.seoTitle || displayName(s) },
    description: s.seoDescription,
    alternates: { canonical: '/' },
    openGraph: { type: 'profile', title: s.seoTitle || displayName(s), description: s.seoDescription, url: '/', images: [og] },
    twitter: { card: 'summary_large_image' },
  };
}

const FOCUS_ICONS = ['scalpel', 'drop', 'wave'];

/** "A, B, C and D." → ["A", "B", "C", "D"] — short chips instead of a paragraph. */
function keywords(text: string, max = 4): string[] {
  return text.replace(/\.$/, '').split(/,\s*|\s+and\s+/).map((t) => t.trim()).filter(Boolean).slice(0, max).map((t) => t[0].toUpperCase() + t.slice(1));
}

export default async function HomePage() {
  const s = await getSettings();
  const profile = await profileBySection();
  const lectures = (await listLectures()).slice(0, 3);
  const media = await getMediaMany([s.heroMediaId, s.portraitMediaId, ...lectures.map((l) => l.cover_media_id)]);
  const name = displayName(s);
  const [first, ...rest] = s.fullName.split(' ');
  const licenses = (profile.license ?? []).map((l) => l.organization || l.title);
  const languages = (profile.language ?? []).map((l) => l.title);
  const focus = (profile.focus ?? []).slice(0, 3);
  const instagram = s.socials.find((x) => /insta/i.test(x.label));
  const surname = s.fullName.split(' ').slice(-1)[0];
  const lines = (s.tagline || '').split(/(?<=\.)\s+/).filter(Boolean);

  return (
    <>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': ['Person', 'Physician'], name, honorificPrefix: s.honorific, honorificSuffix: s.postNominals,
        jobTitle: s.title, description: s.intro, url: SITE_URL, email: s.email ? `mailto:${s.email}` : undefined, knowsLanguage: languages,
        image: s.portraitMediaId ? absoluteUrl(`/media/${s.portraitMediaId}/w960.webp`) : undefined,
        worksFor: s.clinic ? { '@type': 'MedicalOrganization', name: s.clinic, address: s.location } : undefined,
        sameAs: s.socials.map((x) => x.url).filter((u) => u.startsWith('https://') && !u.includes('wa.me')),
      }} />

      {/* 1 — who she is */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="container">
          <div>
            <span className="kicker rise">{s.title}</span>
            <h1 id="hero-title" className="rise" style={{ ['--delay' as string]: '0.08s' }}>
              <em>{s.honorific}</em>{first}<br />{rest.join(' ')}
            </h1>
            <p className="role rise" style={{ ['--delay' as string]: '0.16s' }}>{s.specialty}</p>
            {(s.clinic || s.location) && <p className="place rise" style={{ ['--delay' as string]: '0.2s' }}><Icon name="pin" />{[s.clinic, s.location].filter(Boolean).join(', ')}</p>}
            <div className="actions rise" style={{ ['--delay' as string]: '0.26s' }}>
              <Link href="/about" className="btn">About Dr. {surname}</Link>
              <Link href="/lectures" className="btn btn-outline">Lectures</Link>
            </div>
            <ul className="badges rise" style={{ ['--delay' as string]: '0.34s' }}>
              {licenses.length > 0 && <li><Icon name="shield" />Licensed · {licenses.join(' & ')}</li>}
              {(profile.speaking?.length ?? 0) > 0 && <li><Icon name="mic" />International speaker</li>}
              {languages.length > 0 && <li><Icon name="globe" />{languages.join(' · ')}</li>}
            </ul>
          </div>
          <div className="arch rise" style={{ ['--delay' as string]: '0.12s' }}>
            <div className="arch-frame">
              <Img media={media.get(s.heroMediaId ?? 0) ?? media.get(s.portraitMediaId ?? 0)} alt={name} sizes="(min-width: 900px) 440px, 90vw" priority />
            </div>
          </div>
        </div>
      </section>

      {/* 2 — one idea */}
      {lines.length > 0 && (
        <section className="section bg-white statement" aria-label="Philosophy">
          <div className="container" data-reveal>
            <div className="ornament" />
            <p>{lines.map((l, i) => { const [w, ...r] = l.split(' '); return <span key={i}><em>{w}</em> {r.join(' ')}{i < lines.length - 1 ? ' ' : ''}</span>; })}</p>
            <Link href="/about" className="more">Read her story <Icon name="arrow" /></Link>
          </div>
        </section>
      )}

      {/* 3 — what she does */}
      {focus.length > 0 && (
        <section className="section" aria-labelledby="focus-title">
          <div className="container">
            <div className="head">
              <div><span className="kicker">Expertise</span><h2 id="focus-title" className="title">Areas of <em>focus</em></h2></div>
            </div>
            <div className="cards-3">
              {focus.map((f, i) => (
                <article key={f.id} className="focus-card" data-reveal style={{ ['--delay' as string]: `${i * 0.08}s` }}>
                  <span className="focus-icon"><Icon name={FOCUS_ICONS[i % 3]} /></span>
                  <h3>{f.title.replace(/ care$/, '')}</h3>
                  <ul className="chips">{keywords(f.description).map((k) => <li key={k}>{k}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4 — her teaching */}
      {lectures.length > 0 && (
        <section className="section bg-blush" aria-labelledby="lectures-title">
          <div className="container">
            <div className="head">
              <div><span className="kicker">Teaching</span><h2 id="lectures-title" className="title">Lectures &amp; <em>presentations</em></h2></div>
              <Link href="/lectures" className="more">All lectures <Icon name="arrow" /></Link>
            </div>
            <div className="lecture-grid">
              {lectures.map((l) => <LectureCard key={l.id} l={l} cover={media.get(l.cover_media_id ?? 0) ?? null} />)}
            </div>
          </div>
        </section>
      )}

      {/* 5 — get in touch */}
      <section className="section-sm">
        <div className="container">
          <div className="cta" data-reveal>
            <div>
              <h2>Congress faculty, workshops <em>&amp;</em> physician training</h2>
              <p>For speaking invitations and professional collaborations.</p>
            </div>
            <div className="actions">
              <Link href="/contact" className="btn btn-light">Get in touch</Link>
              {instagram && <a href={instagram.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline"><Icon name={socialIcon(instagram.label)} /> Instagram</a>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
