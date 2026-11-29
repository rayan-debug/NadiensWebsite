'use client';
import { useActionState } from 'react';
import { submitInquiry, type InquiryState } from '@/app/(site)/contact/actions';
import { noResetSubmit } from '../useNoResetSubmit';

const TOPICS = ['Speaking or congress invitation', 'Workshop or physician training', 'Media or interview', 'Professional collaboration', 'Other professional inquiry'];

export function InquiryForm() {
  const [state, action, pending] = useActionState<InquiryState, FormData>(submitInquiry, {});
  if (state.ok) return <div className="form-status ok" role="status">{state.message}</div>;
  const err = (k: string) => state.errors?.[k] && <span className="error" id={`${k}-err`}>{state.errors[k]}</span>;
  return (
    <form onSubmit={noResetSubmit(action)} className="form" noValidate>
      {state.message && !state.ok && <div className="form-status err" role="alert">{state.message}</div>}
      <div className="hp" aria-hidden="true"><label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="form-row two">
        <div className="field"><label htmlFor="name">Name</label><input id="name" name="name" autoComplete="name" required aria-invalid={!!state.errors?.name} aria-describedby="name-err" />{err('name')}</div>
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state.errors?.email} aria-describedby="email-err" />{err('email')}</div>
      </div>
      <div className="form-row two">
        <div className="field"><label htmlFor="organization">Organisation / congress</label><input id="organization" name="organization" autoComplete="organization" /></div>
        <div className="field"><label htmlFor="event_date">Event date (if any)</label><input id="event_date" name="event_date" placeholder="e.g. March 2027" /></div>
      </div>
      <div className="field"><label htmlFor="topic">Type of inquiry</label><select id="topic" name="topic" defaultValue={TOPICS[0]}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></div>
      <div className="field">
        <label htmlFor="message">Message</label>
        <textarea id="message" name="message" required aria-invalid={!!state.errors?.message} aria-describedby="message-hint message-err" />
        <span className="hint" id="message-hint">For professional inquiries only. Please do not include personal health information or medical records.</span>
        {err('message')}
      </div>
      <label style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', fontSize: 'var(--step--1)', color: 'var(--ink-2)' }}>
        <input type="checkbox" name="consent" style={{ marginTop: 4 }} />
        <span>This is a professional inquiry and I have not included medical information. My details are used only to reply.</span>
      </label>
      {err('consent')}
      <div><button className="btn" disabled={pending}>{pending ? 'Sending…' : 'Send inquiry'}</button></div>
    </form>
  );
}
