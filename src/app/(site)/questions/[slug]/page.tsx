import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getQuestionBySlug, getSettings, parseJson, displayName, getArticle, getLecture, listQuestions } from '@/lib/content';
import { canView } from '@/lib/access';
import { Icon } from '@/components/Icon';
import { Share } from '@/components/site/Share';
import { JsonLd } from '@/components/site/JsonLd';
import { absoluteUrl } from '@/lib/site';
import { stripHtml, truncate } from '@/lib/format';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const q = await getQuestionBySlug((await params).slug);
  if (!q || q.status !== 'published') return { title: 'Question', robots: { index: false } };
  const desc = truncate(stripHtml(q.answer_html), 160);
  return {
    title: q.question, description: desc, alternates: { canonical: `/questions/${q.slug}` },
    openGraph: { title: q.question, description: desc, images: [`/og?title=${encodeURIComponent(q.question)}&kicker=${encodeURIComponent('Questions & answers')}`] },
  };
}

export default async function QuestionPage({ params }: Props) {
  const q = await getQuestionBySlug((await params).slug);
  if (!q) notFound();
  const access = await canView(q.status);
  if (!access.ok) notFound();
  const s = await getSettings();
  const relArticles = (await Promise.all(parseJson<number[]>(q.related_article_ids, []).map(getArticle))).filter((a) => a && a.status === 'published');
  const relLectures = (await Promise.all(parseJson<number[]>(q.related_lecture_ids, []).map(getLecture))).filter((l) => l && l.status === 'published');
  const more = (await listQuestions()).filter((x) => x.id !== q.id && x.category === q.category).slice(0, 4);

  return (
    <article>
      {!q.is_sample && <JsonLd data={{ '@context': 'https://schema.org', '@type': 'QAPage', mainEntity: { '@type': 'Question', name: q.question, answerCount: 1, acceptedAnswer: { '@type': 'Answer', text: stripHtml(q.answer_html), author: { '@type': 'Person', name: displayName(s) } } } }} />}
      {access.preview && <div className="sample-banner">Preview — this answer is <strong>{q.status}</strong>.</div>}
      <header className="page-hero">
        <div className="container-narrow">
          <p className="eyebrow"><Link href="/questions" style={{ textDecoration: 'none' }}>Questions &amp; answers</Link> · {q.category}</p>
          <h1 style={{ maxWidth: '24ch' }}>{q.question}</h1>
        </div>
      </header>
      <div className="container-narrow section-tight">
        {q.is_sample ? <div className="notice" role="note" style={{ marginBottom: '2rem' }}><Icon name="info" /><span><strong>Sample answer</strong> drafted from lecture material, pending Dr. {s.fullName.split(' ').slice(-1)[0]}’s review.</span></div> : null}
        <p className="eyebrow plain" style={{ marginBottom: '1rem' }}>Answered by {displayName(s)}</p>
        <div className="prose" dangerouslySetInnerHTML={{ __html: q.answer_html }} />
        {(relArticles.length > 0 || relLectures.length > 0) && (
          <ul className="file-list" style={{ maxWidth: 'var(--max-text)' }}>
            {relArticles.map((a) => <li key={'a' + a!.id}><Link href={`/articles/${a!.slug}`}><span>{a!.title}</span><span className="ft">Article</span></Link></li>)}
            {relLectures.map((l) => <li key={'l' + l!.id}><Link href={`/lectures/${l!.slug}`}><span>{l!.title}</span><span className="ft">Lecture</span></Link></li>)}
          </ul>
        )}
        <div className="disclaimer-box">{s.medicalDisclaimer} Please do not send personal medical information through this website.</div>
        <div style={{ marginTop: '2rem' }}><Share url={absoluteUrl(`/questions/${q.slug}`)} title={q.question} /></div>
        {more.length > 0 && (
          <section style={{ marginTop: 'var(--space-8)' }}>
            <p className="eyebrow">More on {q.category}</p>
            <ul className="file-list">{more.map((m) => <li key={m.id}><Link href={`/questions/${m.slug}`}><span>{m.question}</span><Icon name="arrow" width={14} height={14} /></Link></li>)}</ul>
          </section>
        )}
      </div>
    </article>
  );
}
