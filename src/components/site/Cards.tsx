import Link from 'next/link';
import type { Article, Lecture, Media } from '@/lib/types';
import { Img } from '../Img';
import { Icon } from '../Icon';
import { formatDate } from '@/lib/format';

export function lectureWhen(l: Lecture) {
  return l.event_date_label || (l.event_date ? formatDate(l.event_date) : '');
}

export function LectureMeta({ l }: { l: Lecture }) {
  const parts = [l.event_name, l.location, lectureWhen(l)].filter(Boolean);
  if (!parts.length) parts.push(l.topic || 'Lecture');
  return <p className="lecture-meta">{parts.map((p) => <span key={p}>{p}</span>)}</p>;
}

export function LectureFeature({ l, cover, flip, priority }: { l: Lecture; cover: Media | null; flip?: boolean; priority?: boolean }) {
  return (
    <Link href={`/lectures/${l.slug}`} className={`lecture-feature${flip ? ' flip' : ''}`} data-reveal>
      <div className="lecture-cover">
        <Img media={cover} alt={`${l.title} — cover`} sizes="(min-width: 900px) 60vw, 100vw" priority={priority} />
        <span className="play"><Icon name="present" width={14} height={14} /> View lecture</span>
      </div>
      <div>
        <LectureMeta l={l} />
        <h3 className="lecture-title">{l.title}</h3>
        {l.subtitle && <p className="lecture-subtitle">{l.subtitle}</p>}
        {l.summary && <p className="lecture-summary">{l.summary}</p>}
        <span className="link-arrow">Open the lecture <Icon name="arrow" /></span>
      </div>
    </Link>
  );
}

export function LectureCard({ l, cover }: { l: Lecture; cover: Media | null }) {
  return (
    <Link href={`/lectures/${l.slug}`} className="card-link">
      <div className="lecture-cover">
        <Img media={cover} alt={`${l.title} — cover`} sizes="(min-width: 1100px) 33vw, (min-width: 700px) 50vw, 100vw" />
        <span className="play"><Icon name="present" width={14} height={14} /> View</span>
      </div>
      <LectureMeta l={l} />
      <h3>{l.title}</h3>
      {l.summary && <p>{l.summary}</p>}
    </Link>
  );
}

export function ArticleCard({ a, cover, lead, sizes }: { a: Article; cover: Media | null; lead?: boolean; sizes?: string }) {
  return (
    <Link href={`/articles/${a.slug}`} className={`article-card${lead ? ' lead' : ''}`} data-reveal>
      <div className="thumb"><Img media={cover} alt="" sizes={sizes ?? '(min-width: 960px) 33vw, 100vw'} /></div>
      <div className="stack" style={{ display: 'grid', gap: '0.6rem' }}>
        <p className="meta-line">
          {a.category && <span>{a.category}</span>}
          {a.category && <span className="dot" />}
          <span>{a.reading_minutes} min read</span>
          {a.is_sample ? <><span className="dot" /><span>Sample</span></> : null}
        </p>
        <h3>{a.title}</h3>
        {a.excerpt && <p className="excerpt">{a.excerpt}</p>}
      </div>
    </Link>
  );
}
