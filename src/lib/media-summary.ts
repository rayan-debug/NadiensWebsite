import type { Media } from './types';

export interface MediaSummary { id: number; kind: Media['kind']; title: string; alt: string; name: string; size: number; ext: string; url: string; thumb: string | null; visibility: string; width: number | null; height: number | null; created_at: string }

export function summarize(m: Media | null | undefined): MediaSummary | null {
  if (!m) return null;
  let v: { w: number; url: string }[] = [];
  try { v = JSON.parse(m.variants || '[]'); } catch { /* none */ }
  return {
    id: m.id, kind: m.kind, title: m.title, alt: m.alt, name: m.original_name, size: Number(m.size), ext: m.ext,
    url: m.url, thumb: v[0]?.url ?? null,
    visibility: m.visibility, width: m.width, height: m.height, created_at: m.created_at,
  };
}
