import type { Media } from './types';

export interface MediaSummary { id: number; kind: Media['kind']; title: string; alt: string; name: string; size: number; ext: string; url: string; thumb: string | null; visibility: string; width: number | null; height: number | null; created_at: string }

export function summarize(m: Media | null | undefined): MediaSummary | null {
  if (!m) return null;
  const v = JSON.parse(m.variants || '[]') as number[];
  return {
    id: m.id, kind: m.kind, title: m.title, alt: m.alt, name: m.original_name, size: m.size, ext: m.ext,
    url: `/media/${m.id}/file.${m.ext}?v=${m.version}`,
    thumb: v.length ? `/media/${m.id}/w${v[0]}.webp?v=${m.version}` : null,
    visibility: m.visibility, width: m.width, height: m.height, created_at: m.created_at,
  };
}
