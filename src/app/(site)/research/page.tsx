import type { Metadata } from 'next';
import { getMediaMany, getSettings, listResearch, profileBySection, displayName } from '@/lib/content';
import { RESEARCH_KINDS } from '@/lib/types';
import { Icon } from '@/components/Icon';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: 'Academic portfolio',
    description: `Education, certifications, research, publications and conference participation of ${displayName(s)}.`,
    alternates: { canonical: '/research' },
    openGraph: { images: [`/og?title=${encodeURIComponent('Academic portfolio')}&kicker=${encodeURIComponent(displayName(s))}`] },
  };
}

const kindLabel = (k: string) => RESEARCH_KINDS.find((x) => x.key === k)?.label ?? k;

export default async function ResearchPage() {
  const profile = await profileBySection();
  const entries = await listResearch();
  const pdfs = await getMediaMany(entries.map((e) => e.pdf_media_id));
  const publications = entries.filter((e) => ['publication', 'journal_article', 'research_project'].includes(e.kind));
  const activity = entries.filter((e) => !['publication', 'journal_article', 'research_project'].includes(e.kind));

  const Entry = ({ e }: { e: (typeof entries)[number] }) => {
    const pdf = pdfs.get(e.pdf_media_id ?? 0);
    return (
      <div className="pub" data-reveal>
        <div><p className="kind">{kindLabel(e.kind)}</p><p className="when">{e.date_label}</p></div>
        <div>
          <h3>{e.title}</h3>
          {e.venue && <p className="venue">{e.venue}</p>}
          {e.authors && <p className="authors">{e.authors}</p>}
          {e.abstract && <p className="abstract">{e.abstract}</p>}
          {(e.doi || e.url || pdf) && (
            <p className="links">
              {e.doi && <a className="link-arrow" href={`https://doi.org/${e.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}`} target="_blank" rel="noopener noreferrer">DOI {e.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')} <Icon name="external" /></a>}
              {e.url && <a className="link-arrow" href={e.url} target="_blank" rel="noopener noreferrer">Publication <Icon name="external" /></a>}
              {pdf && <a className="link-arrow" href={`/media/${pdf.id}/file.pdf?v=${pdf.version}`} target="_blank">PDF <Icon name="download" /></a>}
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <header className="page-hero">
        <div className="container">
          <p className="eyebrow">Studies, research &amp; publications</p>
          <h1>Academic <em>portfolio</em></h1>
          <p className="lede">Degrees, specialist training and certification, alongside conference participation, research and publications.</p>
        </div>
      </header>
      <section className="section">
        <div className="container academic-grid">
          <div>
            <p className="eyebrow plain" style={{ marginBottom: '1rem' }}>Degrees &amp; specialist training</p>
            {(profile.education ?? []).map((e) => (
              <div className="degree" key={e.id} data-reveal>
                <span className="yr">{e.period.replace(/^Completed\s+/i, '')}</span>
                <h3>{e.title}</h3>
                <p>{[e.organization, e.location].filter(Boolean).join(' · ')}</p>
                {e.description && <p>{e.description}</p>}
              </div>
            ))}
          </div>
          <div>
            <p className="eyebrow plain" style={{ marginBottom: '1rem' }}>Certification &amp; licensure</p>
            {[...(profile.certification ?? []), ...(profile.license ?? [])].map((e) => (
              <div className="degree" key={e.id} data-reveal>
                {e.period && <span className="yr">{e.period}</span>}
                <h3>{e.title}</h3>
                <p>{[e.organization, e.location].filter(Boolean).join(' · ')}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section" style={{ background: 'var(--surface)' }}>
        <div className="container-narrow">
          <div className="section-head"><p className="eyebrow">Conferences &amp; continuing education</p><h2 className="section-title">Academic <em>activity</em></h2></div>
          {activity.length ? activity.map((e) => <Entry key={e.id} e={e} />) : <div className="placeholder-panel"><h3>Coming soon</h3><p>Conference participation and courses will be listed here.</p></div>}
        </div>
      </section>
      <section className="section">
        <div className="container-narrow">
          <div className="section-head"><p className="eyebrow">Research &amp; publications</p><h2 className="section-title">Published <em>work</em></h2></div>
          {publications.length ? publications.map((e) => <Entry key={e.id} e={e} />) : (
            <div className="placeholder-panel">
              <h3>Publications will appear here</h3>
              <p>Journal articles, research projects and abstracts — each with authors, DOI and PDF where available.</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
