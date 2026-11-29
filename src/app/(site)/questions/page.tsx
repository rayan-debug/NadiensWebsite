import type { Metadata } from 'next';
import { getSettings, listQuestions, displayName } from '@/lib/content';
import { QaBrowser } from '@/components/site/QaBrowser';
import { JsonLd } from '@/components/site/JsonLd';
import { stripHtml } from '@/lib/format';
import { Icon } from '@/components/Icon';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: 'Questions & answers',
    description: `Educational answers from ${displayName(s)} to common questions about intimate health, skin and treatments.`,
    alternates: { canonical: '/questions' },
    openGraph: { images: [`/og?title=${encodeURIComponent('Questions & answers')}&kicker=${encodeURIComponent(displayName(s))}`] },
  };
}

export default async function QuestionsPage() {
  const s = await getSettings();
  const qs = await listQuestions();
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.filter((q) => !q.is_sample).map((q) => ({ '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: stripHtml(q.answer_html) } })) }} />
      <header className="page-hero">
        <div className="container">
          <p className="eyebrow">Questions &amp; answers</p>
          <h1>Questions, answered <em>carefully</em></h1>
          <p className="lede">A curated set of common questions, answered for education. Questions are selected and written by Dr. {s.fullName.split(' ').slice(-1)[0]}; this is not a forum for personal medical advice.</p>
        </div>
      </header>
      <section className="section">
        <div className="container">
          <div className="notice neutral" role="note" style={{ marginBottom: 'var(--space-7)', maxWidth: '52rem' }}>
            <Icon name="info" />
            <span>{s.medicalDisclaimer} Please do not send personal medical details or records through this website — book a consultation with your own doctor instead.</span>
          </div>
          <QaBrowser items={qs.map((q) => ({ id: q.id, slug: q.slug, question: q.question, answer: q.answer_html, category: q.category || 'General', tags: q.tags, featured: !!q.featured, sample: !!q.is_sample }))} />
        </div>
      </section>
    </>
  );
}
