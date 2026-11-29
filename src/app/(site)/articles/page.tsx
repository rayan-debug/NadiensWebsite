import type { Metadata } from 'next';
import { getMediaMany, getSettings, listArticles, displayName } from '@/lib/content';
import { ArticleCard } from '@/components/site/Cards';
import { STATIC_EXPORT } from '@/lib/static';

type Props = { searchParams: Promise<{ category?: string }> };

export function generateMetadata(): Metadata {
  const s = getSettings();
  return {
    title: 'Articles & medical insights',
    description: `Educational articles by ${displayName(s)} on intimate anatomy, skin, pigmentation and regenerative gynecology.`,
    alternates: { canonical: '/articles' },
    openGraph: { images: [`/og?title=${encodeURIComponent('Articles & medical insights')}&kicker=${encodeURIComponent(displayName(s))}`] },
  };
}

export default async function ArticlesPage({ searchParams }: Props) {
  const { category } = await searchParams;
  const all = listArticles();
  const categories = Array.from(new Set(all.map((a) => a.category).filter(Boolean)));
  const articles = category ? all.filter((a) => a.category === category) : all;
  const media = getMediaMany(articles.map((a) => a.cover_media_id));
  const [lead, ...rest] = articles;

  return (
    <>
      <header className="page-hero">
        <div className="container">
          <p className="eyebrow">Articles &amp; medical insights</p>
          <h1>Notes on anatomy, skin <em>&amp;</em> treatment logic</h1>
          <p className="lede">Educational writing for patients and clinicians. Nothing here replaces an individual consultation.</p>
          {categories.length > 1 && !STATIC_EXPORT && (
            <nav className="filter-pills" aria-label="Categories" style={{ marginTop: '2rem' }}>
              <a href="/articles" className="tag" aria-current={!category ? 'page' : undefined} style={!category ? { background: 'var(--ink)', color: 'var(--surface)', borderColor: 'var(--ink)' } : undefined}>All</a>
              {categories.map((c) => (
                <a key={c} href={`/articles?category=${encodeURIComponent(c)}`} className="tag" aria-current={category === c ? 'page' : undefined} style={category === c ? { background: 'var(--ink)', color: 'var(--surface)', borderColor: 'var(--ink)' } : undefined}>{c}</a>
              ))}
            </nav>
          )}
        </div>
      </header>
      <section className="section">
        <div className="container">
          {!lead ? (
            <div className="empty-state"><h3>No articles yet</h3><p>New writing will appear here.</p></div>
          ) : (
            <>
              <div className="articles-lead" style={{ marginBottom: 'var(--space-9)' }}>
                <ArticleCard a={lead} cover={media.get(lead.cover_media_id ?? 0) ?? null} lead sizes="(min-width: 960px) 55vw, 100vw" />
                <div className="side">{rest.slice(0, 2).map((a) => <ArticleCard key={a.id} a={a} cover={media.get(a.cover_media_id ?? 0) ?? null} sizes="160px" />)}</div>
              </div>
              {rest.length > 2 && <div className="card-grid">{rest.slice(2).map((a) => <ArticleCard key={a.id} a={a} cover={media.get(a.cover_media_id ?? 0) ?? null} />)}</div>}
            </>
          )}
        </div>
      </section>
    </>
  );
}
