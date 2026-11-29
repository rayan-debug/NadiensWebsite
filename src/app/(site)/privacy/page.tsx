import type { Metadata } from 'next';
import { getSettings, displayName } from '@/lib/content';

export const metadata: Metadata = { title: 'Privacy', alternates: { canonical: '/privacy' } };

export default async function Privacy() {
  const s = await getSettings();
  return (
    <>
      <section className="page-head"><div className="container"><span className="kicker">Legal</span><h1>Privacy <em>notice</em></h1></div></section>
      <section className="section-sm" style={{ paddingTop: 0 }}><div className="narrow prose">
        <p className="lead">This website collects as little information as possible.</p>
        <h2>Visit statistics</h2>
        <p>We count page views per day and page. No cookies are set for visitors, and no IP addresses, device identifiers or personal data are stored for these statistics.</p>
        <h2>Inquiries</h2>
        <p>If you send a professional inquiry, your name, email, organisation and message are stored so that {displayName(s)} can reply. They are not shared or used for marketing. Please do not include health information. You can ask for your message to be deleted at {s.email || 'the contact address on this site'}.</p>
        <h2>Third-party services</h2>
        <p>Links to Instagram, LinkedIn and other platforms take you to services with their own privacy policies. Embedded videos load from privacy-enhanced players where available.</p>
      </div></section>
    </>
  );
}
