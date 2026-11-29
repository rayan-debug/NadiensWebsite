import type { Metadata } from 'next';
import { getMediaMany, getSettings, listLectures, displayName } from '@/lib/content';
import { LectureCard } from '@/components/site/Cards';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: 'Lectures',
    description: `Congress lectures and presentations by ${displayName(s)}.`,
    alternates: { canonical: '/lectures' },
    openGraph: { images: [`/og?title=${encodeURIComponent('Lectures & presentations')}&kicker=${encodeURIComponent(displayName(s))}`] },
  };
}

export default async function LecturesPage() {
  const lectures = await listLectures();
  const media = await getMediaMany(lectures.map((l) => l.cover_media_id));
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="kicker">Teaching</span>
          <h1>Lectures &amp; <em>presentations</em></h1>
          <p className="lede">Congress lectures and masterclasses — view the slides or present them full screen.</p>
        </div>
      </section>
      <section className="section-sm" style={{ paddingTop: 0 }}>
        <div className="container">
          {lectures.length === 0
            ? <p className="empty">Lectures will appear here.</p>
            : <div className="lecture-grid">{lectures.map((l) => <LectureCard key={l.id} l={l} cover={media.get(l.cover_media_id ?? 0) ?? null} />)}</div>}
        </div>
      </section>
    </>
  );
}
