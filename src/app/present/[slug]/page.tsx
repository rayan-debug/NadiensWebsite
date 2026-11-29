import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLectureBySlug, getMediaMany } from '@/lib/content';
import { canView } from '@/lib/access';
import { PdfPresenter } from '@/components/present/PdfPresenter';
import { DeckPresenter } from '@/components/present/DeckPresenter';
import '../present.css';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ mode?: string; slide?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = getLectureBySlug((await params).slug);
  return { title: l ? `Presenting · ${l.title}` : 'Presentation', robots: { index: false, follow: false } };
}

export default async function PresentPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { mode, slide } = await searchParams;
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
  return <PdfPresenter title={l.title} pdfUrl={files.pdf} pptxUrl={files.pptx} back={back} deckHref={l.deck_url ? `/present/${l.slug}?mode=deck` : null} startSlide={Number(slide) || 1} storageKey={`present:${l.slug}`} />;
}
