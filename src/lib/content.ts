import 'server-only';
import { db } from './db';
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

export function getSettings(): SiteSettings {
  const rows = db().prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    try { out[r.key] = JSON.parse(r.value); } catch { /* ignore corrupt value */ }
  }
  return out as unknown as SiteSettings;
}

export function saveSettings(partial: Partial<SiteSettings>) {
  const stmt = db().prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );
  db().transaction(() => {
    for (const [k, v] of Object.entries(partial)) stmt.run(k, JSON.stringify(v));
  })();
}

export const displayName = (s: SiteSettings) =>
  [s.honorific, s.fullName].filter(Boolean).join(' ');

/* ------------------------------------------------------------------ media */

export function getMedia(id: number | null | undefined): Media | null {
  if (!id) return null;
  return (db().prepare('SELECT * FROM media WHERE id = ?').get(id) as Media) ?? null;
}

export function getMediaMany(ids: (number | null | undefined)[]): Map<number, Media> {
  const clean = [...new Set(ids.filter((x): x is number => !!x))];
  const map = new Map<number, Media>();
  if (!clean.length) return map;
  const rows = db()
    .prepare(`SELECT * FROM media WHERE id IN (${clean.map(() => '?').join(',')})`)
    .all(...clean) as Media[];
  for (const r of rows) map.set(r.id, r);
  return map;
}

/* ------------------------------------------------------------------ profile */

export function getProfileItems(section?: string, includeHidden = false): ProfileItem[] {
  const where: string[] = [];
  const args: unknown[] = [];
  if (section) { where.push('section = ?'); args.push(section); }
  if (!includeHidden) where.push('visible = 1');
  const sql = `SELECT * FROM profile_items ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY section, sort_order, id`;
  return db().prepare(sql).all(...args) as ProfileItem[];
}

export function profileBySection(includeHidden = false): Record<string, ProfileItem[]> {
  const out: Record<string, ProfileItem[]> = {};
  for (const item of getProfileItems(undefined, includeHidden)) (out[item.section] ??= []).push(item);
  return out;
}

/* ------------------------------------------------------------------ lectures */

export function listLectures(opts: { status?: Status | 'any'; featured?: boolean; limit?: number } = {}): Lecture[] {
  const status = opts.status ?? 'published';
  const where: string[] = [];
  const args: unknown[] = [];
  if (status !== 'any') { where.push('status = ?'); args.push(status); }
  if (opts.featured) where.push('featured = 1');
  const sql = `SELECT * FROM lectures ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY featured DESC, COALESCE(NULLIF(event_date,''), '0000') DESC, id ASC
    ${opts.limit ? 'LIMIT ' + Number(opts.limit) : ''}`;
  return db().prepare(sql).all(...args) as Lecture[];
}

export function getLectureBySlug(slug: string): Lecture | null {
  return (db().prepare('SELECT * FROM lectures WHERE slug = ?').get(slug) as Lecture) ?? null;
}

export function getLecture(id: number): Lecture | null {
  return (db().prepare('SELECT * FROM lectures WHERE id = ?').get(id) as Lecture) ?? null;
}

/* ------------------------------------------------------------------ articles */

export function listArticles(opts: { status?: Status | 'any'; featured?: boolean; limit?: number; excludeId?: number } = {}): Article[] {
  const status = opts.status ?? 'published';
  const where: string[] = [];
  const args: unknown[] = [];
  if (status !== 'any') { where.push('status = ?'); args.push(status); }
  if (opts.featured) where.push('featured = 1');
  if (opts.excludeId) { where.push('id != ?'); args.push(opts.excludeId); }
  const sql = `SELECT * FROM articles ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY COALESCE(published_at, created_at) DESC, id DESC
    ${opts.limit ? 'LIMIT ' + Number(opts.limit) : ''}`;
  return db().prepare(sql).all(...args) as Article[];
}

export function getArticleBySlug(slug: string): Article | null {
  return (db().prepare('SELECT * FROM articles WHERE slug = ?').get(slug) as Article) ?? null;
}

export function getArticle(id: number): Article | null {
  return (db().prepare('SELECT * FROM articles WHERE id = ?').get(id) as Article) ?? null;
}

/** Related = same category first, then shared tags, then most recent. */
export function relatedArticles(a: Article, limit = 3): Article[] {
  const pool = listArticles({ excludeId: a.id });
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

export function listQuestions(opts: { status?: Status | 'any'; featured?: boolean; limit?: number } = {}): Question[] {
  const status = opts.status ?? 'published';
  const where: string[] = [];
  const args: unknown[] = [];
  if (status !== 'any') { where.push('status = ?'); args.push(status); }
  if (opts.featured) where.push('featured = 1');
  const sql = `SELECT * FROM questions ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY featured DESC, sort_order, id DESC ${opts.limit ? 'LIMIT ' + Number(opts.limit) : ''}`;
  return db().prepare(sql).all(...args) as Question[];
}

export function getQuestionBySlug(slug: string): Question | null {
  return (db().prepare('SELECT * FROM questions WHERE slug = ?').get(slug) as Question) ?? null;
}

export function getQuestion(id: number): Question | null {
  return (db().prepare('SELECT * FROM questions WHERE id = ?').get(id) as Question) ?? null;
}

/* ------------------------------------------------------------------ research */

export function listResearch(status: Status | 'any' = 'published'): Research[] {
  const sql = `SELECT * FROM research ${status === 'any' ? '' : 'WHERE status = ?'}
    ORDER BY sort_date DESC, id DESC`;
  return (status === 'any' ? db().prepare(sql).all() : db().prepare(sql).all(status)) as Research[];
}

export function getResearch(id: number): Research | null {
  return (db().prepare('SELECT * FROM research WHERE id = ?').get(id) as Research) ?? null;
}

/* ------------------------------------------------------------------ helpers */

export function splitTags(s: string | null | undefined): string[] {
  return (s ?? '').split(',').map((t) => t.trim()).filter(Boolean);
}

export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try { return JSON.parse(s) as T; } catch { return fallback; }
}

export function counts() {
  const q = (sql: string) => (db().prepare(sql).get() as { n: number }).n;
  return {
    lectures: q("SELECT COUNT(*) n FROM lectures WHERE status = 'published'"),
    articles: q("SELECT COUNT(*) n FROM articles WHERE status = 'published'"),
    questions: q("SELECT COUNT(*) n FROM questions WHERE status = 'published'"),
    research: q("SELECT COUNT(*) n FROM research WHERE status = 'published'"),
    drafts:
      q("SELECT COUNT(*) n FROM lectures WHERE status = 'draft'") +
      q("SELECT COUNT(*) n FROM articles WHERE status = 'draft'") +
      q("SELECT COUNT(*) n FROM questions WHERE status = 'draft'") +
      q("SELECT COUNT(*) n FROM research WHERE status = 'draft'"),
    inquiries: q("SELECT COUNT(*) n FROM inquiries WHERE status = 'new'"),
    media: q('SELECT COUNT(*) n FROM media'),
  };
}
