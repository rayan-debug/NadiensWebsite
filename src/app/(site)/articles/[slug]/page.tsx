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
  const s = await getSettings();
  const desc = a.seo_description || a.excerpt;
  const images = [`/og?title=${encodeURIComponent(a.title)}&kicker=${encodeURIComponent(a.category || 'Article')}`, ...(a.cover_media_id ? [`/media/${a.cover_media_id}/w1600.webp`] : [])];
  return {
    title: a.seo_title || a.title,
    description: desc,
    alternates: { canonical: `/articles/${a.slug}` },
    authors: [{ name: a.author || displayName(s) }],
    openGraph: { type: 'article', title: a.title, description: desc, url: `/articles/${a.slug}`, publishedTime: a.published_at ?? undefined, modifiedTime: a.updated_at, authors: [a.author || displayName(s)], tags: splitTags(a.tags), images },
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
  const portrait = await getMedia(s.portraitMediaId);
  const related = await relatedArticles(a);
  const relMedia = await getMediaMany(related.map((r) => r.cover_media_id));
  const url = absoluteUrl(`/articles/${a.slug}`);

  return (
    <article>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'MedicalScholarlyArticle', headline: a.title, alternativeHeadline: a.subtitle, description: a.excerpt,
        datePublished: a.published_at, dateModified: a.updated_at, url, mainEntityOfPage: url,
        image: cover ? absoluteUrl(`/media/${cover.id}/w1600.webp`) : undefined,
        author: { '@type': 'Person', name: a.author || displayName(s), url: absoluteUrl('/about') },
        keywords: splitTags(a.tags).join(', '), articleSection: a.category,
      }} />
      {access.preview && <div className="sample-banner">Preview — this article is <strong>{a.status}</strong> and is not visible to the public.</div>}
      <header className="article-hero container">
        <p className="eyebrow plain" style={{ justifyContent: 'center' }}>{a.category || 'Article'}</p>
        <h1>{a.title}</h1>
        {a.subtitle && <p className="subtitle">{a.subtitle}</p>}
        <p className="meta-line">
          <span>{a.author || displayName(s)}</span><span className="dot" />
          {a.published_at && <><span>{formatDate(a.published_at)}</span><span className="dot" /></>}
          <span>{a.reading_minutes} min read</span>
        </p>
      </header>
      {cover && (
        <figure className="article-cover container">
          <div className="frame"><Img media={cover} alt={cover.alt} sizes="(min-width: 1100px) 1100px, 100vw" priority /></div>
          {a.cover_caption && <figcaption>{a.cover_caption}</figcaption>}
        </figure>
      )}
      <div className="container article-layout">
        <aside className="article-aside">
          <div className="author">
            {portrait && <Img media={portrait} alt="" sizes="44px" />}
            <div><strong style={{ fontWeight: 500 }}>{a.author || displayName(s)}</strong><br /><span>{s.title}</span></div>
          </div>
          <Share url={url} title={a.title} />
        </aside>
        <div>
          {a.is_sample ? (
            <div className="notice" role="note" style={{ marginBottom: '2rem' }}>
              <Icon name="info" />
              <span><strong>Sample article.</strong> Drafted from Dr. {s.fullName.split(' ').slice(-1)[0]}’s lecture material to show the reading layout. It is pending her review and approval.</span>
            </div>
          ) : null}
          <div className="prose" dangerouslySetInnerHTML={{ __html: a.body_html }} />
          {splitTags(a.tags).length > 0 && <div className="card-tags" style={{ marginTop: '2.5rem' }}>{splitTags(a.tags).map((t) => <span className="tag" key={t}>{t}</span>)}</div>}
          <div className="disclaimer-box">{s.medicalDisclaimer}</div>
        </div>
        <div aria-hidden="true" />
      </div>
      {related.length > 0 && (
        <section className="section" style={{ background: 'var(--surface)', marginTop: 'var(--space-9)' }}>
          <div className="container">
            <div className="section-head split">
              <div><p className="eyebrow">Keep reading</p><h2 className="section-title" style={{ marginTop: '1rem', fontSize: 'var(--step-3)' }}>Related articles</h2></div>
              <p><Link href="/articles" className="link-arrow">All articles <Icon name="arrow" /></Link></p>
            </div>
            <div className="card-grid">{related.map((r) => <ArticleCard key={r.id} a={r} cover={relMedia.get(r.cover_media_id ?? 0) ?? null} />)}</div>
          </div>
        </section>
      )}
    </article>
  );
}
