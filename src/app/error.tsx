'use client';
import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: '2rem', textAlign: 'center' }}>
      <div>
        <p className="eyebrow plain" style={{ justifyContent: 'center' }}>Something went wrong</p>
        <h1 style={{ fontSize: 'var(--step-4)', fontWeight: 300, marginTop: '1rem' }}>This page could not be loaded.</h1>
        <p style={{ marginTop: '2rem' }}><button className="btn" onClick={reset}>Try again</button></p>
        {error.digest && <p style={{ marginTop: '1rem', color: 'var(--muted)', fontSize: '0.8rem' }}>Reference: {error.digest}</p>}
      </div>
    </main>
  );
}
