import type { Metadata } from 'next';
import { getSettings, displayName } from '@/lib/content';
import { InquiryForm } from '@/components/site/InquiryForm';
import { Icon, socialIcon } from '@/components/Icon';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return { title: 'Contact', description: `Speaking, congress and professional inquiries for ${displayName(s)}.`, alternates: { canonical: '/contact' } };
}

export default async function ContactPage() {
  const s = await getSettings();
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="kicker">Contact</span>
          <h1>Let’s <em>talk</em></h1>
          <p className="lede">For congress invitations, workshops, physician training and media. Patients: please contact the clinic directly.</p>
        </div>
      </section>
      <section className="section-sm" style={{ paddingTop: 0 }}>
        <div className="container contact-grid">
          <div className="contact-cards">
            {s.speakingEmail && <a className="contact-card" href={`mailto:${s.speakingEmail}`}><span className="ic"><Icon name="mail" /></span><div><span>Email</span><strong>{s.speakingEmail}</strong></div></a>}
            {s.clinic && <div className="contact-card"><span className="ic"><Icon name="pin" /></span><div><span>Practice</span><strong>{[s.clinic, s.location].filter(Boolean).join(', ')}</strong></div></div>}
            {s.socials.map((x) => (
              <a key={x.url} className="contact-card" href={x.url} target="_blank" rel="noopener noreferrer"><span className="ic"><Icon name={socialIcon(x.label)} /></span><div><span>{x.label}</span><strong>{x.handle}</strong></div></a>
            ))}
          </div>
          <div className="form-card">
            <h2 style={{ fontSize: '1.75rem', marginBottom: '1.25rem' }}>Send a message</h2>
            <InquiryForm />
          </div>
        </div>
      </section>
    </>
  );
}
