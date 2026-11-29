import Link from 'next/link';
import './globals.css';

export default function NotFound() {
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '2rem', textAlign: 'center' }}>
      <div>
        <p className="eyebrow plain" style={{ justifyContent: 'center' }}>Page not found</p>
        <h1 style={{ fontSize: 'var(--step-5)', fontWeight: 300, marginTop: '1rem' }}>This page has <em style={{ color: 'var(--accent)' }}>moved</em> or never existed.</h1>
        <p style={{ marginTop: '2rem', display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/" className="btn">Home</Link><Link href="/lectures" className="btn btn-ghost">Lectures</Link>
        </p>
      </div>
    </main>
  );
}
