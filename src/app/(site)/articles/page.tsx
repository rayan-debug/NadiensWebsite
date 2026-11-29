import type { Metadata } from 'next';
import { getMediaMany, getSettings, listArticles, displayName } from '@/lib/content';
import { ArticleCard } from '@/components/site/Cards';
import { InsightsTabs } from '@/components/site/InsightsTabs';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: 'Insights',
    description: `Educational articles by ${displayName(s)} on intimate health, skin and treatment.`,
    alternates: { canonical: '/articles' },
    openGraph: { images: [`/og?title=Insights&kicker=${encodeURIComponent(displayName(s))}`] },
  };
}

export default async function ArticlesPage() {
  const articles = await listArticles();
  const media = await getMediaMany(articles.map((a) => a.cover_media_id));
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="kicker">Insights</span>
          <h1>Clear answers, <em>written simply</em></h1>
          <p className="lede">Short educational reads on anatomy, skin and treatment — not a substitute for a consultation.</p>
          <InsightsTabs current="articles" />
        </div>
      </section>
      <section className="section-sm" style={{ paddingTop: 0 }}>
        <div className="container">
          {articles.length === 0 ? <p className="empty">Articles will appear here.</p>
            : <div className="article-grid">{articles.map((a) => <ArticleCard key={a.id} a={a} cover={media.get(a.cover_media_id ?? 0) ?? null} />)}</div>}
        </div>
      </section>
    </>
  );
}
