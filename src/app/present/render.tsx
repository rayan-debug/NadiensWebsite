import { notFound } from 'next/navigation';
import { getLectureBySlug, getMediaMany } from '@/lib/content';
import { canView } from '@/lib/access';
import { PdfPresenter } from '@/components/present/PdfPresenter';
import { DeckPresenter } from '@/components/present/DeckPresenter';
import './present.css';

/** Shared by /present/[slug] (PDF slides) and /present/[slug]/deck (interactive deck). */
export async function renderPresenter(slug: string, mode: 'pdf' | 'deck', startSlide = 1) {
  const l = getLectureBySlug(slug);
  if (!l) notFound();
  if (!(await canView(l.status)).ok) notFound();
  const m = getMediaMany([l.pdf_media_id, l.pptx_media_id]);
  const pdf = m.get(l.pdf_media_id ?? 0);
  const pptx = m.get(l.pptx_media_id ?? 0);
  const files = {
    pdf: pdf ? `/media/${pdf.id}/file.pdf?v=${pdf.version}` : null,
    pptx: pptx ? `/media/${pptx.id}/file.${pptx.ext}?v=${pptx.version}&download` : null,
  };
  const back = `/lectures/${l.slug}`;

  if ((mode === 'deck' || !pdf) && l.deck_url) {
    return <DeckPresenter title={l.title} src={l.deck_url} back={back} pdfHref={pdf ? `/present/${l.slug}` : null} />;
  }
  return <PdfPresenter title={l.title} pdfUrl={files.pdf} pptxUrl={files.pptx} back={back} deckHref={l.deck_url ? `/present/${l.slug}/deck` : null} startSlide={startSlide} storageKey={`present:${l.slug}`} />;
}
