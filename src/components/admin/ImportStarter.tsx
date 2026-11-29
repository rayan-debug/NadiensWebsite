'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** One-click import of the starter content, shown while the site is empty. */
export function ImportStarter() {
  const [state, setState] = useState<'idle' | 'working' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const router = useRouter();
  const run = async () => {
    setState('working');
    try {
      const res = await fetch('/api/admin/import', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (res.ok || res.status === 409) { router.refresh(); return; }
      setState('error'); setMessage(body.error || `The import failed (${res.status}).`);
    } catch {
      setState('error'); setMessage('The connection dropped. Check the dashboard in a minute, then try again if nothing appeared.');
    }
  };
  return (
    <section className="adm-panel" style={{ marginBottom: 18, borderColor: 'var(--a-accent)' }}>
      <div className="adm-panel-body" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: 26 }}>Your website is empty — load the starter content</h2>
        <p style={{ color: 'var(--a-ink-2)' }}>This adds the profile and CV, the three lectures with their slides, photographs, and the sample articles and Q&amp;A (marked “Sample” until you approve them). It runs once and takes about a minute.</p>
        {state === 'error' && <div className="adm-note danger">{message}</div>}
        <div><button className="adm-btn accent" onClick={run} disabled={state === 'working'}>{state === 'working' ? 'Importing… please keep this page open' : 'Import starter content'}</button></div>
      </div>
    </section>
  );
}
