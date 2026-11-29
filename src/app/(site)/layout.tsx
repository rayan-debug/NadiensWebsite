import { after } from 'next/server';
import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { PageView, RevealObserver } from '@/components/site/Reveal';
import { getSettings, hasContent } from '@/lib/content';
import { autoImportIfEmpty } from '@/lib/seed';

export const dynamic = 'force-dynamic';
// The first visit to an empty site loads the starter content in the background.
export const maxDuration = 300;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const ready = await hasContent();
  if (!ready) after(autoImportIfEmpty);
  const monogram = s.fullName.split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || 'N';
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      {!ready && <div className="setup-banner" role="status">The website is being set up — please refresh in a minute.</div>}
      <Header name={[s.honorific, s.fullName].filter(Boolean).join(' ')} monogram={monogram} />
      <main id="main">{children}</main>
      <Footer settings={s} />
      <RevealObserver />
      <PageView />
    </>
  );
}
