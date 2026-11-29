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
      <section className="page-head">
        <div className="narrow">
          <Link href="/questions" className="more" style={{ fontSize: '0.875rem' }}><Icon name="arrow-left" /> Questions &amp; answers</Link>
          <h1 style={{ fontSize: 'clamp(2.2rem, 1.6rem + 2.4vw, 3.4rem)' }}>{q.question}</h1>
        </div>
      </section>
      <div className="narrow" style={{ paddingBottom: '4rem' }}>
        {q.is_sample ? <div className="notice" role="note" style={{ marginBottom: '1.5rem' }}><Icon name="info" /><span>Draft answer, pending Dr. {s.fullName.split(' ').slice(-1)[0]}’s review.</span></div> : null}
        <div className="prose" dangerouslySetInnerHTML={{ __html: q.answer_html }} />
        {(relArticles.length > 0 || relLectures.length > 0) && (
          <ul className="files" style={{ marginTop: '2rem' }}>
            {relArticles.map((a) => <li key={'a' + a!.id}><Link href={`/articles/${a!.slug}`}>{a!.title} <small>Article</small></Link></li>)}
            {relLectures.map((l) => <li key={'l' + l!.id}><Link href={`/lectures/${l!.slug}`}>{l!.title} <small>Lecture</small></Link></li>)}
          </ul>
        )}
        <div style={{ marginTop: '2rem' }}><Share url={absoluteUrl(`/questions/${q.slug}`)} title={q.question} /></div>
        <p className="fineprint">{s.medicalDisclaimer} Please do not send personal medical information through this website.</p>
        {more.length > 0 && (
          <div style={{ marginTop: '3rem' }}>
            <span className="kicker">More on {q.category}</span>
            <div className="qa-list" style={{ marginTop: '1rem' }}>{more.map((m) => <Link key={m.id} href={`/questions/${m.slug}`} className="qa-item" style={{ display: 'block', padding: '1rem 1.35rem', textDecoration: 'none' }}>{m.question}</Link>)}</div>
          </div>
        )}
      </div>
    </article>
  );
}
