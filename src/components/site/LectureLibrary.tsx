'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Icon } from '../Icon';

export interface LectureItem {
  id: number; slug: string; title: string; subtitle: string; summary: string; topic: string;
  tags: string[]; meta: string[]; year: string; formats: string[];
  cover: { src: string; srcSet: string } | null;
}

export function LectureLibrary({ items }: { items: LectureItem[] }) {
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('All');
  const topics = useMemo(() => ['All', ...Array.from(new Set(items.map((i) => i.topic).filter(Boolean)))], [items]);
  const filtered = items.filter((i) => {
    if (topic !== 'All' && i.topic !== topic) return false;
    if (!q.trim()) return true;
    const hay = [i.title, i.subtitle, i.summary, i.topic, ...i.tags, ...i.meta].join(' ').toLowerCase();
    return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  });

  return (
    <>
      <div className="toolbar">
        <label className="search-field">
          <span className="visually-hidden">Search lectures</span>
          <Icon name="search" />
          <input type="search" placeholder="Search by title, topic, congress…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="filter-pills" role="group" aria-label="Filter by topic">
          {topics.map((t) => <button key={t} aria-pressed={topic === t} onClick={() => setTopic(t)}>{t}</button>)}
        </div>
      </div>
      <p className="meta-line" aria-live="polite" style={{ marginBottom: '2rem' }}>{filtered.length} {filtered.length === 1 ? 'lecture' : 'lectures'}</p>
      {filtered.length === 0 ? (
        <div className="empty-state"><h3>No lectures match</h3><p>Try a different word, or clear the topic filter.</p></div>
      ) : (
        <div className="card-grid">
          {filtered.map((l) => (
            <Link key={l.id} href={`/lectures/${l.slug}`} className="card-link">
              <div className="lecture-cover">
                {l.cover
                  ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={l.cover.src} srcSet={l.cover.srcSet} sizes="(min-width: 1100px) 33vw, (min-width: 700px) 50vw, 100vw" alt="" loading="lazy" decoding="async" />
                  : null}
                <span className="play"><Icon name="present" width={14} height={14} /> View</span>
              </div>
              <p className="lecture-meta">{(l.meta.length ? l.meta : [l.topic || 'Lecture']).map((m) => <span key={m}>{m}</span>)}</p>
              <h3>{l.title}</h3>
              {l.subtitle && <p style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: '1.15rem', color: 'var(--accent)', marginTop: '-0.4rem' }}>{l.subtitle}</p>}
              <div className="card-tags">{l.formats.map((f) => <span key={f} className="tag tag-accent">{f}</span>)}</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
