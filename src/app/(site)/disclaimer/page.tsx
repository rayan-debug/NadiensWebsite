import type { Metadata } from 'next';
import { getSettings, displayName } from '@/lib/content';

export const metadata: Metadata = { title: 'Medical disclaimer', alternates: { canonical: '/disclaimer' } };

export default async function Disclaimer() {
  const s = await getSettings();
  return (
    <>
      <section className="page-head"><div className="container"><span className="kicker">Legal</span><h1>Medical <em>disclaimer</em></h1></div></section>
      <section className="section-sm" style={{ paddingTop: 0 }}><div className="narrow prose">
        <p className="lead">{s.medicalDisclaimer}</p>
        <h2>Educational purpose</h2>
        <p>Articles, lectures, answers and other materials published on this website by {displayName(s)} are provided for general education and professional discussion. They do not constitute medical advice for any individual and do not create a doctor–patient relationship.</p>
        <h2>Professional material</h2>
        <p>Lectures and presentations were prepared for audiences of medical professionals. Techniques, products and doses discussed in them are for context and must not be used without appropriate training, assessment and regulatory approval in your country.</p>
        <h2>Seek individual care</h2>
        <p>Always consult a qualified healthcare professional about your own health. Do not delay or disregard professional advice because of something you have read here. In an emergency, contact your local emergency services.</p>
        <h2>Images and cases</h2>
        <p>Clinical images, where shown, are used with consent and are illustrative only. Results vary between individuals.</p>
        <h2>No personal medical information</h2>
        <p>Please do not send medical records, photographs or personal health details through this website.</p>
      </div></section>
    </>
  );
}
