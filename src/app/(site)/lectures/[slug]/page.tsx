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
    title: l.seo_title || l.title, description: desc, alternates: { canonical: `/lectures/${l.slug}` },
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
  const youtube = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/.exec(l.video_url)?.[1];
  const vimeo = /vimeo\.com\/(\d+)/.exec(l.video_url)?.[1];
  const meta = [l.event_name, l.location, lectureWhen(l), l.duration, l.slide_count ? `${l.slide_count} slides` : ''].filter(Boolean);

  return (
    <article>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'PresentationDigitalDocument', name: l.title, alternativeHeadline: l.subtitle, description: l.summary, url: absoluteUrl(`/lectures/${l.slug}`), author: { '@type': 'Person', name: displayName(s) }, keywords: splitTags(l.tags).join(', ') }} />
      {access.preview && <div className="setup-banner">Preview — this lecture is {l.status} and not visible to the public.</div>}
      <header className="lec-head">
        <div className="container">
          <Link href="/lectures" className="more" style={{ fontSize: '0.875rem' }}><Icon name="arrow-left" /> All lectures</Link>
          <h1>{l.title}</h1>
          {l.subtitle && <p className="sub">{l.subtitle}</p>}
          {meta.length > 0 && <ul className="lec-meta">{meta.map((m) => <li key={m}>{m}</li>)}</ul>}
          <div className="lec-stage"><Img media={cover} alt={`${l.title} — title slide`} sizes="(min-width: 1200px) 1150px, 100vw" priority /></div>
          {(pdf || l.deck_url) && (
            <div className="lec-actions">
              <Link href={l.deck_url ? `/present/${l.slug}?mode=deck` : `/present/${l.slug}`} className="btn"><Icon name="present" /> Present full screen</Link>
              {pdf && l.deck_url && <Link href={`/present/${l.slug}`} className="btn btn-outline">PDF slides</Link>}
            </div>
          )}
        </div>
      </header>

      <div className="container lec-body">
        <div>
          <div className="prose" dangerouslySetInnerHTML={{ __html: l.description_html || `<p>${l.summary}</p>` }} />
          {(youtube || vimeo || video) && (
            <div style={{ marginTop: '2.5rem' }}>
              {youtube && <iframe className="video-frame" src={`https://www.youtube-nocookie.com/embed/${youtube}`} title={`${l.title} — recording`} allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy" />}
              {!youtube && vimeo && <iframe className="video-frame" src={`https://player.vimeo.com/video/${vimeo}`} title={`${l.title} — recording`} allow="fullscreen; picture-in-picture" loading="lazy" />}
              {!youtube && !vimeo && video && <video className="video-frame" controls preload="metadata" src={`/media/${video.id}/file.${video.ext}`} />}
            </div>
          )}
          <p className="fineprint">Prepared for a professional medical audience. {s.medicalDisclaimer}</p>
        </div>
        <aside className="side-card">
          <h2>Files</h2>
          <ul className="files">
            {l.deck_url && <li><a href={l.deck_url} target="_blank" rel="noopener">Interactive version <small>Browser ↗</small></a></li>}
            {pdf && <li><a href={`/media/${pdf.id}/file.pdf?download`}>Slides (PDF) <small>{formatBytes(Number(pdf.size))}</small></a></li>}
            {pptx && <li><a href={`/media/${pptx.id}/file.${pptx.ext}?download`}>PowerPoint <small>{formatBytes(Number(pptx.size))}</small></a></li>}
            {resources.map((r) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener">{r.label} <small>↗</small></a></li>)}
          </ul>
          <h2>Share</h2>
          <Share url={absoluteUrl(`/lectures/${l.slug}`)} title={`${l.title} — ${displayName(s)}`} />
        </aside>
      </div>

      {others.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="head"><div><span className="kicker">More</span><h2 className="title">Other <em>lectures</em></h2></div></div>
            <div className="lecture-grid">{others.map((o) => <LectureCard key={o.id} l={o} cover={otherMedia.get(o.cover_media_id ?? 0) ?? null} />)}</div>
          </div>
        </section>
      )}
    </article>
  );
}
