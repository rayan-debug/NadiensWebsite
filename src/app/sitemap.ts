import type { MetadataRoute } from 'next';
import { listArticles, listLectures, listQuestions } from '@/lib/content';
import { absoluteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

const d = (s: string | null | undefined) => (s ? new Date(s.replace(' ', 'T') + 'Z') : new Date());

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['', '/about', '/lectures', '/articles', '/questions', '/research', '/contact'].map((p) => ({ url: absoluteUrl(p || '/'), changeFrequency: 'weekly' as const, priority: p === '' ? 1 : 0.8 }));
  return [
    ...pages,
    ...(await listLectures()).map((l) => ({ url: absoluteUrl(`/lectures/${l.slug}`), lastModified: d(l.updated_at), priority: 0.9 })),
    ...(await listArticles()).map((a) => ({ url: absoluteUrl(`/articles/${a.slug}`), lastModified: d(a.updated_at), priority: 0.7 })),
    ...(await listQuestions()).map((q) => ({ url: absoluteUrl(`/questions/${q.slug}`), lastModified: d(q.updated_at), priority: 0.5 })),
  ];
}
