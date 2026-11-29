import Link from 'next/link';
import type { Article, Lecture, Media } from '@/lib/types';
import { Img } from '../Img';
import { Icon } from '../Icon';
import { formatDate } from '@/lib/format';

export function lectureWhen(l: Lecture) {
  return l.event_date_label || (l.event_date ? formatDate(l.event_date) : '');
}

export function LectureCard({ l, cover }: { l: Lecture; cover: Media | null }) {
  const meta = [l.event_name, lectureWhen(l)].filter(Boolean).join(' · ') || l.topic;
  return (
    <Link href={`/lectures/${l.slug}`} className="lecture-card">
      <div className="cover">
        <Img media={cover} alt="" sizes="(min-width: 1100px) 380px, (min-width: 700px) 50vw, 100vw" />
        {(l.pdf_media_id || l.deck_url) && <span className="badge"><Icon name="present" /> Presentation</span>}
      </div>
      <div style={{ display: 'grid', gap: '0.35rem' }}>
        {meta && <p className="meta">{meta}</p>}
        <h3>{l.title}</h3>
        {l.subtitle && <p className="sub">{l.subtitle}</p>}
      </div>
    </Link>
  );
}

export function ArticleCard({ a, cover }: { a: Article; cover: Media | null }) {
  return (
    <Link href={`/articles/${a.slug}`} className="article-card">
      <div className="thumb"><Img media={cover} alt="" sizes="(min-width: 1100px) 380px, (min-width: 700px) 50vw, 100vw" /></div>
      <p className="meta">{a.category && <span>{a.category}</span>}<span>{a.reading_minutes} min read</span></p>
      <h3>{a.title}</h3>
      {a.excerpt && <p>{a.excerpt}</p>}
    </Link>
  );
}
