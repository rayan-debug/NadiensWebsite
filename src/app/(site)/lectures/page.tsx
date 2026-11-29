import type { Metadata } from 'next';
import { getMediaMany, getSettings, listLectures, splitTags, displayName } from '@/lib/content';
import { LectureFeature } from '@/components/site/Cards';
import { LectureLibrary } from '@/components/site/LectureLibrary';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: 'Lectures & presentations',
    description: `Congress lectures and presentations by ${displayName(s)} — slides, interactive decks and presentation mode.`,
    alternates: { canonical: '/lectures' },
    openGraph: { images: [`/og?title=${encodeURIComponent('Lectures & presentations')}&kicker=${encodeURIComponent(displayName(s))}`] },
  };
}

export default async function LecturesPage() {
  const lectures = await listLectures();
  const media = await getMediaMany(lectures.map((l) => l.cover_media_id));
  const lead = lectures.find((l) => l.featured) ?? lectures[0];
  const items = lectures.map((l) => ({
    id: l.id, slug: l.slug, title: l.title, subtitle: l.subtitle, summary: l.summary, topic: l.topic,
    tags: splitTags(l.tags), meta: [l.event_name, l.location, l.event_date_label].filter(Boolean),
    year: (l.event_date || '').slice(0, 4),
    formats: [l.deck_url && 'Interactive', l.pdf_media_id && 'PDF', l.pptx_media_id && 'PowerPoint', (l.video_url || l.video_media_id) && 'Video'].filter(Boolean) as string[],
    cover: (() => {
      const m = media.get(l.cover_media_id ?? 0);
      if (!m) return null;
      const v = JSON.parse(m.variants || '[]') as { w: number; url: string }[];
      if (!v.length) return { src: m.url, srcSet: '' };
      return { src: (v.find((x) => x.w >= 960) ?? v[v.length - 1]).url, srcSet: v.map((x) => `${x.url} ${x.w}w`).join(', ') };
    })(),
  }));

  return (
    <>
      <header className="page-hero">
        <div className="container">
          <p className="eyebrow">Lecture library</p>
          <h1>Lectures &amp; <em>presentations</em></h1>
          <p className="lede">A permanent home for every congress lecture and masterclass — open the slides, present full screen, or download the original files.</p>
        </div>
      </header>
      {lead && (
        <section className="section-tight" style={{ paddingTop: 'var(--space-8)' }}>
          <div className="container"><LectureFeature l={lead} cover={media.get(lead.cover_media_id ?? 0) ?? null} priority /></div>
        </section>
      )}
      <section className="section" style={{ paddingTop: 'var(--space-7)' }}>
        <div className="container"><LectureLibrary items={items} /></div>
      </section>
    </>
  );
}
