'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Icon } from '../Icon';

interface Q { id: number; slug: string; question: string; answer: string; category: string; tags: string; featured: boolean; sample: boolean }

export function QaBrowser({ items }: { items: Q[] }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const cats = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((i) => m.set(i.category, (m.get(i.category) ?? 0) + 1));
    return [['All', items.length] as const, ...Array.from(m.entries())];
  }, [items]);
  const strip = (h: string) => h.replace(/<[^>]+>/g, ' ');
  const filtered = items.filter((i) => (cat === 'All' || i.category === cat) &&
    (!q.trim() || q.toLowerCase().split(/\s+/).every((w) => (i.question + ' ' + strip(i.answer) + ' ' + i.tags + ' ' + i.category).toLowerCase().includes(w))));

  return (
    <div className="qa-layout">
      <aside>
        <label className="search-field" style={{ display: 'block', marginBottom: '2rem' }}>
          <span className="visually-hidden">Search questions</span>
          <Icon name="search" />
          <input type="search" placeholder="Search questions" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <p className="eyebrow plain" style={{ marginBottom: '0.75rem' }}>Topics</p>
        <ul className="cat-list">
          {cats.map(([c, n]) => <li key={c}><button aria-pressed={cat === c} onClick={() => setCat(c)}><span>{c}</span><span className="n">{n}</span></button></li>)}
        </ul>
      </aside>
      <div>
        <p className="meta-line" aria-live="polite" style={{ marginBottom: '1rem' }}>{filtered.length} {filtered.length === 1 ? 'question' : 'questions'}</p>
        {filtered.length === 0 ? (
          <div className="empty-state"><h3>Nothing matches yet</h3><p>Try another word or topic.</p></div>
        ) : (
          <div className="qa-list">
            {filtered.map((i) => (
              <details className="qa-item" key={i.id} id={i.slug}>
                <summary>
                  <div><span className="qa-cat">{i.category}{i.sample ? ' · Sample' : ''}</span><h3>{i.question}</h3></div>
                  <span className="plus" aria-hidden="true" />
                </summary>
                <div className="qa-answer">
                  <div className="prose" dangerouslySetInnerHTML={{ __html: i.answer }} />
                  <Link href={`/questions/${i.slug}`} className="link-arrow" style={{ justifySelf: 'start' }}>Open &amp; share <Icon name="arrow" /></Link>
                </div>
              </details>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
