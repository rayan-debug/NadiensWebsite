import { Header } from '@/components/site/Header';
import { Footer } from '@/components/site/Footer';
import { PageView, RevealObserver } from '@/components/site/Reveal';
import { getSettings } from '@/lib/content';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const samples = (await (await db()).one<{ n: number }>(
    "SELECT (SELECT COUNT(*) FROM articles WHERE is_sample=1 AND status='published') + (SELECT COUNT(*) FROM questions WHERE is_sample=1 AND status='published') n",
  ))?.n ?? 0;
  const monogram = s.fullName.split(/\s+/).map((w) => w[0]).join('').slice(0, 2) || 'N';
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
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
