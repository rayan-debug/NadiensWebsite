import type { Metadata } from 'next';
import { getLectureBySlug } from '@/lib/content';
import { renderPresenter } from '../../render';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = getLectureBySlug((await params).slug);
  return { title: l ? `Presenting · ${l.title}` : 'Presentation', robots: { index: false, follow: false } };
}

export default async function DeckPage({ params }: Props) {
  return renderPresenter((await params).slug, 'deck');
}
