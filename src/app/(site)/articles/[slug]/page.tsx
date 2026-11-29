import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getArticleBySlug, getMedia, getMediaMany, getSettings, relatedArticles, splitTags, displayName } from '@/lib/content';
import { canView } from '@/lib/access';
import { Img } from '@/components/Img';
import { Icon } from '@/components/Icon';
import { ArticleCard } from '@/components/site/Cards';
import { Share } from '@/components/site/Share';
import { JsonLd } from '@/components/site/JsonLd';
import { absoluteUrl } from '@/lib/site';
import { formatDate } from '@/lib/format';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await getArticleBySlug((await params).slug);
  if (!a || a.status !== 'published') return { title: 'Article', robots: { index: false } };
  const desc = a.seo_description || a.excerpt;
  const images = [`/og?title=${encodeURIComponent(a.title)}&kicker=${encodeURIComponent(a.category || 'Insights')}`];
  return {
    title: a.seo_title || a.title, description: desc, alternates: { canonical: `/articles/${a.slug}` },
    openGraph: { type: 'article', title: a.title, description: desc, url: `/articles/${a.slug}`, publishedTime: a.published_at ?? undefined, tags: splitTags(a.tags), images },
    twitter: { card: 'summary_large_image', title: a.title, description: desc, images },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = await getArticleBySlug((await params).slug);
  if (!a) notFound();
  const access = await canView(a.status);
  if (!access.ok) notFound();
  const s = await getSettings();
  const cover = await getMedia(a.cover_media_id);
  const related = await relatedArticles(a);
  const relMedia = await getMediaMany(related.map((r) => r.cover_media_id));
  const url = absoluteUrl(`/articles/${a.slug}`);
  return (
    <article>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'MedicalScholarlyArticle', headline: a.title, description: a.excerpt, datePublished: a.published_at, dateModified: a.updated_at, url, author: { '@type': 'Person', name: a.author || displayName(s) } }} />
      {access.preview && <div className="setup-banner">Preview — this article is {a.status}.</div>}
      <header className="art-head container">
        <Link href="/articles" className="more" style={{ fontSize: '0.875rem' }}><Icon name="arrow-left" /> Insights</Link>
        <h1>{a.title}</h1>
        {a.subtitle && <p className="sub">{a.subtitle}</p>}
        <p className="meta"><span>{a.author || displayName(s)}</span>{a.published_at && <span>{formatDate(a.published_at)}</span>}<span>{a.reading_minutes} min read</span></p>
      </header>
      {cover && <figure className="art-cover container"><div className="frame"><Img media={cover} alt={cover.alt} sizes="(min-width: 1000px) 1000px, 100vw" priority /></div>{a.cover_caption && <figcaption>{a.cover_caption}</figcaption>}</figure>}
      <div className="narrow section-sm">
        {a.is_sample ? <div className="notice" role="note" style={{ marginBottom: '2rem' }}><Icon name="info" /><span>Draft adapted from Dr. {s.fullName.split(' ').slice(-1)[0]}’s lecture material, pending her review.</span></div> : null}
        <div className="prose" dangerouslySetInnerHTML={{ __html: a.body_html }} />
        <div style={{ marginTop: '2.5rem' }}><Share url={url} title={a.title} /></div>
        <p className="fineprint">{s.medicalDisclaimer}</p>
      </div>
      {related.length > 0 && (
        <section className="section bg-blush">
          <div className="container">
            <div className="head"><div><span className="kicker">Keep reading</span><h2 className="title">Related <em>insights</em></h2></div></div>
            <div className="article-grid">{related.map((r) => <ArticleCard key={r.id} a={r} cover={relMedia.get(r.cover_media_id ?? 0) ?? null} />)}</div>
          </div>
        </section>
      )}
    </article>
  );
}
