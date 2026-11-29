'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Icon } from '../Icon';

interface Q { id: number; slug: string; question: string; answer: string; category: string; tags: string }

export function QaBrowser({ items }: { items: Q[] }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const cats = useMemo(() => ['All', ...Array.from(new Set(items.map((i) => i.category)))], [items]);
  const text = (h: string) => h.replace(/<[^>]+>/g, ' ');
  const shown = items.filter((i) => (cat === 'All' || i.category === cat) && (!q.trim() || q.toLowerCase().split(/\s+/).every((w) => `${i.question} ${text(i.answer)} ${i.tags}`.toLowerCase().includes(w))));
  return (
    <>
      <div className="qa-filter">
        <label className="search"><span className="visually-hidden">Search questions</span><Icon name="search" /><input type="search" placeholder="Search questions" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {cats.length > 2 && <div className="pills" role="group" aria-label="Topics">{cats.map((c) => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}</div>}
      </div>
      {shown.length === 0 ? <p className="empty">No questions match.</p> : (
        <div className="qa-list">
          {shown.map((i) => (
            <details className="qa-item" key={i.id}>
              <summary><h3>{i.question}</h3><span className="plus" aria-hidden="true" /></summary>
              <div className="qa-body">
                <div className="prose" dangerouslySetInnerHTML={{ __html: i.answer }} />
                <Link href={`/questions/${i.slug}`} className="more" style={{ fontSize: '0.875rem' }}>Open &amp; share <Icon name="arrow" /></Link>
              </div>
            </details>
          ))}
        </div>
      )}
    </>
  );
}
