import type { Metadata } from 'next';
import { getSettings, displayName } from '@/lib/content';
import { InquiryForm } from '@/components/site/InquiryForm';
import { Icon, socialIcon } from '@/components/Icon';
import { STATIC_EXPORT } from '@/lib/static';

export function generateMetadata(): Metadata {
  const s = getSettings();
  return { title: 'Contact & speaking', description: `Speaking, congress and professional inquiries for ${displayName(s)}.`, alternates: { canonical: '/contact' } };
}

export default function ContactPage() {
  const s = getSettings();
  return (
    <>
      <header className="page-hero">
        <div className="container">
          <p className="eyebrow">Contact &amp; professional links</p>
          <h1>Speaking, training <em>&amp;</em> collaboration</h1>
          <p className="lede">For congress invitations, workshops, physician training and media. This website does not offer appointment booking or personal medical advice.</p>
        </div>
      </header>
      <section className="section">
        <div className="container contact-grid">
          <div>
            <ul className="contact-list">
              {s.speakingEmail && <li><span className="k">Speaking &amp; congress inquiries</span><a href={`mailto:${s.speakingEmail}`}>{s.speakingEmail}</a></li>}
              {s.email && s.email !== s.speakingEmail && <li><span className="k">Professional email</span><a href={`mailto:${s.email}`}>{s.email}</a></li>}
              {s.clinic && <li><span className="k">Clinical affiliation</span>{s.clinicUrl ? <a href={s.clinicUrl} target="_blank" rel="noopener noreferrer">{s.clinic}</a> : <span className="v">{s.clinic}</span>}{s.location && <span style={{ color: 'var(--muted)' }}>{s.location}</span>}</li>}
              {s.socials.map((x) => (
                <li key={x.url}><span className="k">{x.label}</span><a href={x.url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem' }}><Icon name={socialIcon(x.label)} width={20} height={20} />{x.handle}</a></li>
              ))}
            </ul>
            <p style={{ marginTop: '2rem', color: 'var(--muted)', fontSize: 'var(--step--1)', maxWidth: '30rem' }}>Patients looking for a consultation should contact the clinic directly. Messages sent through this website are not monitored for urgent or medical matters.</p>
          </div>
          <div>
            <p className="eyebrow plain" style={{ marginBottom: '1.5rem' }}>Send a professional inquiry</p>
            {STATIC_EXPORT ? (
              <div className="stack">
                <p style={{ fontSize: 'var(--step-1)', color: 'var(--ink-2)' }}>For congress invitations, workshops, physician training or media, please write by email with the event, date and audience.</p>
                <p style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
                  <a className="btn" href={`mailto:${s.speakingEmail || s.email}?subject=${encodeURIComponent('Speaking inquiry')}`}><Icon name="mail" /> Email a speaking inquiry</a>
                </p>
                <p className="field"><span className="hint">Professional inquiries only — please do not include personal health information.</span></p>
              </div>
            ) : <InquiryForm />}
          </div>
        </div>
      </section>
    </>
  );
}
