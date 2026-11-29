import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { PageView, RevealObserver } from '@/components/site/Reveal';
import { after } from 'next/server';
import { getSettings, hasContent } from '@/lib/content';
import { db } from '@/lib/db';
import { autoImportIfEmpty } from '@/lib/seed';

export const dynamic = 'force-dynamic';
// The first visit to an empty site loads the starter content in the background.
export const maxDuration = 300;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const ready = await hasContent();
  if (!ready) after(autoImportIfEmpty);
  const samples = (await (await db()).one<{ n: number }>(
    "SELECT (SELECT COUNT(*) FROM articles WHERE is_sample=1 AND status='published') + (SELECT COUNT(*) FROM questions WHERE is_sample=1 AND status='published') n",
  ))?.n ?? 0;
  const monogram = s.fullName.split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || 'N';
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      {!ready && (
        <div className="sample-banner" role="status">
          The website is being set up with Dr. Kabboura’s profile, lectures and photographs — refresh in a minute.
        </div>
      )}
      {s.sampleBanner && samples > 0 && (
        <div className="sample-banner" role="note">
          Preview draft — articles and Q&amp;A marked “sample” are adapted from lecture material and await Dr. {s.fullName.split(' ').slice(-1)[0]}’s review.
        </div>
      )}
      <Header name={[s.honorific, s.fullName].filter(Boolean).join(' ')} sub={s.specialty || s.title} monogram={monogram} />
      <main id="main" className="page-enter">{children}</main>
      <Footer settings={s} />
      <RevealObserver />
      <PageView />
    </>
  );
}
