import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLectureBySlug, getMediaMany, getSettings, listLectures, parseJson, splitTags, displayName } from '@/lib/content';
import { canView } from '@/lib/access';
import { Img } from '@/components/Img';
import { Icon } from '@/components/Icon';
import { LectureCard, lectureWhen } from '@/components/site/Cards';
import { Share } from '@/components/site/Share';
import { JsonLd } from '@/components/site/JsonLd';
import { absoluteUrl } from '@/lib/site';
import { formatBytes } from '@/lib/format';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await getLectureBySlug((await params).slug);
  if (!l || l.status !== 'published') return { title: 'Lecture', robots: { index: false } };
  const s = await getSettings();
  const desc = l.seo_description || l.summary;
  const images = l.cover_media_id ? [`/media/${l.cover_media_id}/w1600.webp`] : [`/og?title=${encodeURIComponent(l.title)}&kicker=Lecture`];
  return {
    title: l.seo_title || l.title,
    description: desc,
    alternates: { canonical: `/lectures/${l.slug}` },
    openGraph: { type: 'article', title: `${l.title} — ${displayName(s)}`, description: desc, url: `/lectures/${l.slug}`, images },
    twitter: { card: 'summary_large_image', title: l.title, description: desc, images },
  };
}

export default async function LecturePage({ params }: Props) {
  const l = await getLectureBySlug((await params).slug);
  if (!l) notFound();
  const access = await canView(l.status);
  if (!access.ok) notFound();
  const s = await getSettings();
  const media = await getMediaMany([l.cover_media_id, l.pdf_media_id, l.pptx_media_id, l.video_media_id]);
  const cover = media.get(l.cover_media_id ?? 0) ?? null;
  const pdf = media.get(l.pdf_media_id ?? 0);
  const pptx = media.get(l.pptx_media_id ?? 0);
  const video = media.get(l.video_media_id ?? 0);
  const resources = parseJson<{ label: string; url: string }[]>(l.resources, []);
  const others = (await listLectures()).filter((x) => x.id !== l.id).slice(0, 3);
  const otherMedia = await getMediaMany(others.map((o) => o.cover_media_id));
  const canPresent = !!(pdf || l.deck_url);
  const presentHref = l.deck_url ? `/present/${l.slug}?mode=deck` : `/present/${l.slug}`;
  const youtube = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/.exec(l.video_url)?.[1];
  const vimeo = /vimeo\.com\/(\d+)/.exec(l.video_url)?.[1];

  return (
    <article>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'PresentationDigitalDocument', name: l.title, alternativeHeadline: l.subtitle,
        description: l.summary, url: absoluteUrl(`/lectures/${l.slug}`), image: cover ? absoluteUrl(`/media/${cover.id}/w1600.webp`) : undefined,
        author: { '@type': 'Person', name: displayName(s) }, keywords: splitTags(l.tags).join(', '),
        ...(l.event_name ? { recordedAt: { '@type': 'Event', name: l.event_name, startDate: l.event_date || undefined, location: l.location || undefined } } : {}),
      }} />
      {access.preview && <div className="sample-banner">Preview — this lecture is <strong>{l.status}</strong> and is not visible to the public.</div>}
      <header className="lecture-hero">
        <div className="container">
          <p className="lecture-meta">{[l.event_name, l.location, lectureWhen(l)].filter(Boolean).map((p) => <span key={p}>{p}</span>)}{!l.event_name && <span>{l.topic || 'Lecture'}</span>}</p>
          <h1>{l.title}</h1>
          {l.subtitle && <p className="subtitle">{l.subtitle}</p>}
          <div className="lecture-stage">
            <div className="lecture-cover"><Img media={cover} alt={`${l.title} — title slide`} sizes="(min-width: 1320px) 1240px, 100vw" priority /></div>
            {canPresent && (
              <div className="stage-actions">
                <Link href={presentHref} className="btn btn-light"><Icon name="present" /> Present full screen</Link>
                {pdf && l.deck_url && <Link href={`/present/${l.slug}`} className="btn btn-ghost" style={{ background: 'rgb(252 250 247 / 92%)' }}>PDF slides</Link>}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="container lecture-body">
        <div>
          {l.summary && <p className="prose" style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--step-2)', lineHeight: 1.4, color: 'var(--ink)' }}>{l.summary}</p>}
          <div className="prose" style={{ marginTop: '2rem' }} dangerouslySetInnerHTML={{ __html: l.description_html }} />
          {(youtube || vimeo || video) && (
            <section style={{ marginTop: '3rem' }}>
              <h2 style={{ fontSize: 'var(--step-3)', marginBottom: '1.25rem' }}>Recording</h2>
              {youtube && <iframe className="video-frame" src={`https://www.youtube-nocookie.com/embed/${youtube}`} title={`${l.title} — recording`} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" loading="lazy" />}
              {!youtube && vimeo && <iframe className="video-frame" src={`https://player.vimeo.com/video/${vimeo}`} title={`${l.title} — recording`} allow="fullscreen; picture-in-picture" loading="lazy" />}
              {!youtube && !vimeo && video && <video className="video-frame" controls preload="metadata" src={`/media/${video.id}/file.${video.ext}?v=${video.version}`} />}
            </section>
          )}
          <div className="disclaimer-box">This lecture was prepared for a professional medical audience. {s.medicalDisclaimer}</div>
        </div>

        <aside className="details-card" aria-label="Lecture details">
          <dl>
            {l.event_name && <div><dt>Event</dt><dd>{l.event_name}</dd></div>}
            {lectureWhen(l) && <div><dt>Date</dt><dd>{lectureWhen(l)}</dd></div>}
            {l.location && <div><dt>Location</dt><dd>{l.location}</dd></div>}
            {l.topic && <div><dt>Topic</dt><dd>{l.topic}</dd></div>}
            {(l.duration || l.slide_count) && <div><dt>Format</dt><dd>{[l.duration, l.slide_count ? `${l.slide_count} slides` : ''].filter(Boolean).join(' · ')}</dd></div>}
            {l.audience && <div><dt>Audience</dt><dd>{l.audience}</dd></div>}
          </dl>
          {splitTags(l.tags).length > 0 && <div className="card-tags" style={{ marginTop: '1.5rem' }}>{splitTags(l.tags).map((t) => <span className="tag" key={t}>{t}</span>)}</div>}

          <ul className="file-list">
            {canPresent && <li><Link href={presentHref}><span><Icon name="present" width={16} height={16} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 8 }} />Presentation mode</span><span className="ft">Full screen</span></Link></li>}
            {l.deck_url && <li><a href={l.deck_url} target="_blank" rel="noopener"><span>Interactive deck</span><span className="ft">Browser <Icon name="external" width={12} height={12} style={{ display: 'inline' }} /></span></a></li>}
            {pdf && <li><a href={`/media/${pdf.id}/file.pdf?v=${pdf.version}&download`}><span>Slides (PDF)</span><span className="ft">{formatBytes(pdf.size)} <Icon name="download" width={12} height={12} style={{ display: 'inline' }} /></span></a></li>}
            {pptx && <li><a href={`/media/${pptx.id}/file.${pptx.ext}?v=${pptx.version}&download`}><span>Original PowerPoint</span><span className="ft">{formatBytes(pptx.size)} <Icon name="download" width={12} height={12} style={{ display: 'inline' }} /></span></a></li>}
            {resources.map((r) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener"><span>{r.label}</span><span className="ft">Resource <Icon name="external" width={12} height={12} style={{ display: 'inline' }} /></span></a></li>)}
          </ul>
          <p className="eyebrow plain" style={{ marginTop: '2rem' }}>Share this lecture</p>
          <Share url={absoluteUrl(`/lectures/${l.slug}`)} title={`${l.title} — ${displayName(s)}`} />
        </aside>
      </div>

      {others.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-head"><p className="eyebrow">More lectures</p></div>
            <div className="card-grid">{others.map((o) => <LectureCard key={o.id} l={o} cover={otherMedia.get(o.cover_media_id ?? 0) ?? null} />)}</div>
          </div>
        </section>
      )}
    </article>
  );
}
