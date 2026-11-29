import type { Metadata } from 'next';
import { getSettings, listQuestions, displayName } from '@/lib/content';
import { QaBrowser } from '@/components/site/QaBrowser';
import { InsightsTabs } from '@/components/site/InsightsTabs';
import { JsonLd } from '@/components/site/JsonLd';
import { stripHtml } from '@/lib/format';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return { title: 'Questions & answers', description: `Educational answers from ${displayName(s)} to common questions.`, alternates: { canonical: '/questions' } };
}

export default async function QuestionsPage() {
  const s = await getSettings();
  const qs = await listQuestions();
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.filter((q) => !q.is_sample).map((q) => ({ '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: stripHtml(q.answer_html) } })) }} />
      <section className="page-head">
        <div className="container">
          <span className="kicker">Insights</span>
          <h1>Questions &amp; <em>answers</em></h1>
          <p className="lede">Common questions, answered for education. {s.medicalDisclaimer}</p>
          <InsightsTabs current="questions" />
        </div>
      </section>
      <section className="section-sm" style={{ paddingTop: 0 }}>
        <div className="narrow" style={{ maxWidth: 860 }}>
          <QaBrowser items={qs.map((q) => ({ id: q.id, slug: q.slug, question: q.question, answer: q.answer_html, category: q.category || 'General', tags: q.tags }))} />
        </div>
      </section>
    </>
  );
}
