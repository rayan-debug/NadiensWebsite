import 'server-only';
import { db, tx } from './db';
import type {
  Article, Lecture, Media, ProfileItem, Question, Research, SiteSettings, Status,
} from './types';

/* ------------------------------------------------------------------ settings */

export const DEFAULT_SETTINGS: SiteSettings = {
  fullName: 'Nadeen Kabboura',
  honorific: 'Dr.',
  postNominals: 'MD',
  title: 'Obstetrics and Gynecology Specialist',
  specialty: 'Functional, regenerative and aesthetic gynecology',
  tagline: '',
  intro: '',
  bioHtml: '',
  philosophy: [],
  philosophyQuote: '',
  philosophySource: '',
  location: '',
  clinic: '',
  clinicUrl: '',
  email: '',
  speakingEmail: '',
  phone: '',
  socials: [],
  portraitMediaId: null,
  heroMediaId: null,
  aboutMediaId: null,
  speakingMediaId: null,
  galleryMediaIds: [],
  ogMediaId: null,
  seoTitle: '',
  seoDescription: '',
  medicalDisclaimer:
    'Content on this website is for general education and professional discussion. It does not replace an individual consultation, diagnosis or treatment plan.',
  sampleBanner: true,
};

export async function getSettings(): Promise<SiteSettings> {
  const rows = await (await db()).all<{ key: string; value: string }>('SELECT key, value FROM settings');
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key === 'importLock') continue;
    try { out[r.key] = JSON.parse(r.value); } catch { /* ignore corrupt value */ }
  }
  return out as unknown as SiteSettings;
}

export async function saveSettings(partial: Partial<SiteSettings>) {
  await tx(async (q) => {
    for (const [k, v] of Object.entries(partial)) {
      await q.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [k, JSON.stringify(v)]);
    }
  });
}

export const displayName = (s: SiteSettings) =>
  [s.honorific, s.fullName].filter(Boolean).join(' ');

/* ------------------------------------------------------------------ media */

export async function getMedia(id: number | null | undefined): Promise<Media | null> {
  if (!id) return null;
  return (await db()).one<Media>('SELECT * FROM media WHERE id = ?', [id]);
}

export async function getMediaMany(ids: (number | null | undefined)[]): Promise<Map<number, Media>> {
  const clean = [...new Set(ids.filter((x): x is number => !!x))];
  const map = new Map<number, Media>();
  if (!clean.length) return map;
  const rows = await (await db()).all<Media>(`SELECT * FROM media WHERE id IN (${clean.map(() => '?').join(',')})`, clean);
  for (const r of rows) map.set(r.id, r);
  return map;
}

/* ------------------------------------------------------------------ profile */

export async function getProfileItems(section?: string, includeHidden = false): Promise<ProfileItem[]> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (section) { where.push('section = ?'); args.push(section); }
  if (!includeHidden) where.push('visible = 1');
  const sql = `SELECT * FROM profile_items ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY section, sort_order, id`;
  return (await db()).all<ProfileItem>(sql, args);
}

export async function profileBySection(includeHidden = false): Promise<Record<string, ProfileItem[]>> {
  const out: Record<string, ProfileItem[]> = {};
  for (const item of await getProfileItems(undefined, includeHidden)) (out[item.section] ??= []).push(item);
  return out;
}

/* ------------------------------------------------------------------ lectures */

export async function listLectures(opts: { status?: Status | 'any'; featured?: boolean; limit?: number } = {}): Promise<Lecture[]> {
  const status = opts.status ?? 'published';
  const where: string[] = [];
  const args: unknown[] = [];
  if (status !== 'any') { where.push('status = ?'); args.push(status); }
  if (opts.featured) where.push('featured = 1');
  const sql = `SELECT * FROM lectures ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY featured DESC, COALESCE(NULLIF(event_date,''), '0000') DESC, id ASC
    ${opts.limit ? 'LIMIT ' + Number(opts.limit) : ''}`;
  return (await db()).all<Lecture>(sql, args);
}

export async function getLectureBySlug(slug: string): Promise<Lecture | null> {
  return (await db()).one<Lecture>('SELECT * FROM lectures WHERE slug = ?', [slug]);
}

export async function getLecture(id: number): Promise<Lecture | null> {
  if (!Number.isInteger(id)) return null;
  return (await db()).one<Lecture>('SELECT * FROM lectures WHERE id = ?', [id]);
}

/* ------------------------------------------------------------------ articles */

export async function listArticles(opts: { status?: Status | 'any'; featured?: boolean; limit?: number; excludeId?: number } = {}): Promise<Article[]> {
  const status = opts.status ?? 'published';
  const where: string[] = [];
  const args: unknown[] = [];
  if (status !== 'any') { where.push('status = ?'); args.push(status); }
  if (opts.featured) where.push('featured = 1');
  if (opts.excludeId) { where.push('id != ?'); args.push(opts.excludeId); }
  const sql = `SELECT * FROM articles ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY COALESCE(published_at, created_at) DESC, id DESC
    ${opts.limit ? 'LIMIT ' + Number(opts.limit) : ''}`;
  return (await db()).all<Article>(sql, args);
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  return (await db()).one<Article>('SELECT * FROM articles WHERE slug = ?', [slug]);
}

export async function getArticle(id: number): Promise<Article | null> {
  if (!Number.isInteger(id)) return null;
  return (await db()).one<Article>('SELECT * FROM articles WHERE id = ?', [id]);
}

/** Related = same category first, then shared tags, then most recent. */
export async function relatedArticles(a: Article, limit = 3): Promise<Article[]> {
  const pool = await listArticles({ excludeId: a.id });
  const tags = new Set(splitTags(a.tags));
  return pool
    .map((p) => ({
      p,
      score: (p.category && p.category === a.category ? 3 : 0) + splitTags(p.tags).filter((t) => tags.has(t)).length,
    }))
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map((x) => x.p);
}

/* ------------------------------------------------------------------ questions */

export async function listQuestions(opts: { status?: Status | 'any'; featured?: boolean; limit?: number } = {}): Promise<Question[]> {
  const status = opts.status ?? 'published';
  const where: string[] = [];
  const args: unknown[] = [];
  if (status !== 'any') { where.push('status = ?'); args.push(status); }
  if (opts.featured) where.push('featured = 1');
  const sql = `SELECT * FROM questions ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY featured DESC, sort_order, id DESC ${opts.limit ? 'LIMIT ' + Number(opts.limit) : ''}`;
  return (await db()).all<Question>(sql, args);
}

export async function getQuestionBySlug(slug: string): Promise<Question | null> {
  return (await db()).one<Question>('SELECT * FROM questions WHERE slug = ?', [slug]);
}

export async function getQuestion(id: number): Promise<Question | null> {
  if (!Number.isInteger(id)) return null;
  return (await db()).one<Question>('SELECT * FROM questions WHERE id = ?', [id]);
}

/* ------------------------------------------------------------------ research */

export async function listResearch(status: Status | 'any' = 'published'): Promise<Research[]> {
  const sql = `SELECT * FROM research ${status === 'any' ? '' : 'WHERE status = ?'}
    ORDER BY sort_date DESC, id DESC`;
  return (await db()).all<Research>(sql, status === 'any' ? [] : [status]);
}

export async function getResearch(id: number): Promise<Research | null> {
  if (!Number.isInteger(id)) return null;
  return (await db()).one<Research>('SELECT * FROM research WHERE id = ?', [id]);
}

/* ------------------------------------------------------------------ helpers */

export function splitTags(s: string | null | undefined): string[] {
  return (s ?? '').split(',').map((t) => t.trim()).filter(Boolean);
}

export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try { return JSON.parse(s) as T; } catch { return fallback; }
}

export async function counts() {
  return (await (await db()).one<Record<string, number>>(`SELECT
    (SELECT COUNT(*) FROM lectures WHERE status = 'published') AS lectures,
    (SELECT COUNT(*) FROM articles WHERE status = 'published') AS articles,
    (SELECT COUNT(*) FROM questions WHERE status = 'published') AS questions,
    (SELECT COUNT(*) FROM research WHERE status = 'published') AS research,
    (SELECT COUNT(*) FROM lectures WHERE status = 'draft') + (SELECT COUNT(*) FROM articles WHERE status = 'draft')
      + (SELECT COUNT(*) FROM questions WHERE status = 'draft') + (SELECT COUNT(*) FROM research WHERE status = 'draft') AS drafts,
    (SELECT COUNT(*) FROM inquiries WHERE status = 'new') AS inquiries,
    (SELECT COUNT(*) FROM media) AS media`))!;
}

/** True once the starter content (or the owner's own profile) has been saved. */
export async function hasContent(): Promise<boolean> {
  return !!(await (await db()).one("SELECT 1 FROM settings WHERE key = 'fullName'"));
}
