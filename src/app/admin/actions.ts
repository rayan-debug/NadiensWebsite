'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, tx } from '@/lib/db';
import { hashPassword, passwordProblem, requireOwner, requireUser, revokeOtherSessions, verifyPassword } from '@/lib/auth';
import { getMedia, getMediaMany, saveSettings } from '@/lib/content';
import { deleteMedia, mediaUsage, syncMediaVisibility } from '@/lib/media';
import { plain, sanitizeRichText } from '@/lib/sanitize';
import { readingMinutes, slugify, stripHtml } from '@/lib/format';
import { recordActivity, log } from '@/lib/log';
import { PROFILE_SECTIONS, RESEARCH_KINDS, type SocialLink } from '@/lib/types';

export interface ActionResult { ok: boolean; message?: string; errors?: Record<string, string>; id?: number; redirect?: string }

/* ------------------------------------------------------------------ helpers */

const str = (fd: FormData, k: string, max = 500) => plain(fd.get(k), max);
const num = (fd: FormData, k: string) => { const n = Number(fd.get(k)); return Number.isFinite(n) && n > 0 ? Math.floor(n) : null; };
const bool = (fd: FormData, k: string) => (fd.get(k) === 'on' || fd.get(k) === '1' ? 1 : 0);
const status = (fd: FormData) => { const s = String(fd.get('status')); return s === 'published' || s === 'archived' ? s : 'draft'; };
const mediaId = async (fd: FormData, k: string) => { const id = num(fd, k); return id && (await getMedia(id)) ? id : null; };
const tags = (s: string) => s.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 20).join(', ');

function issues(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) out[String(i.path[0])] ??= i.message;
  return out;
}

async function uniqueSlug(table: 'lectures' | 'articles' | 'questions', wanted: string, id: number | null): Promise<string> {
  const base = slugify(wanted);
  let slug = base;
  for (let n = 2; ; n++) {
    const hit = (await (await db()).one(`SELECT id FROM ${table} WHERE slug = ?`, [slug])) as { id: number } | undefined;
    if (!hit || hit.id === id) return slug;
    slug = `${base}-${n}`;
  }
}

/** After any content change: update which files are public and refresh every page. */
async function afterChange() {
  await syncMediaVisibility();
  revalidatePath('/', 'layout');
}

const urlish = z.string().max(500).refine((v) => !v || /^(https:\/\/|\/)/.test(v), 'Use a link starting with https:// or /');

/* ------------------------------------------------------------------ lectures */

const LectureSchema = z.object({
  title: z.string().min(2, 'Give the lecture a title.').max(200),
  deck_url: urlish,
  video_url: urlish,
  event_date: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Use the date picker.'),
});

export async function saveLecture(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = num(fd, 'id');
  const parsed = LectureSchema.safeParse({ title: str(fd, 'title', 200), deck_url: str(fd, 'deck_url'), video_url: str(fd, 'video_url'), event_date: str(fd, 'event_date', 10) });
  if (!parsed.success) return { ok: false, errors: issues(parsed.error), message: 'Please check the highlighted fields.' };

  let resources: { label: string; url: string }[] = [];
  try {
    resources = (JSON.parse(String(fd.get('resources') || '[]')) as { label: string; url: string }[])
      .map((r) => ({ label: plain(r.label, 120), url: plain(r.url, 500) }))
      .filter((r) => r.label && /^(https:\/\/|\/)/.test(r.url));
  } catch { /* keep empty */ }

  const st = status(fd);
  const row = {
    title: parsed.data.title,
    slug: await uniqueSlug('lectures', str(fd, 'slug', 100) || parsed.data.title, id),
    subtitle: str(fd, 'subtitle', 300),
    summary: str(fd, 'summary', 1000),
    description_html: sanitizeRichText(String(fd.get('description_html') ?? '')),
    event_name: str(fd, 'event_name', 200),
    event_date: parsed.data.event_date,
    event_date_label: str(fd, 'event_date_label', 80),
    location: str(fd, 'location', 200),
    topic: str(fd, 'topic', 80),
    tags: tags(str(fd, 'tags', 500)),
    audience: str(fd, 'audience', 120),
    duration: str(fd, 'duration', 80),
    slide_count: num(fd, 'slide_count'),
    cover_media_id: await mediaId(fd, 'cover_media_id'),
    pdf_media_id: await mediaId(fd, 'pdf_media_id'),
    pptx_media_id: await mediaId(fd, 'pptx_media_id'),
    video_media_id: await mediaId(fd, 'video_media_id'),
    video_url: parsed.data.video_url,
    deck_url: parsed.data.deck_url,
    resources: JSON.stringify(resources),
    featured: bool(fd, 'featured'),
    status: st,
    seo_title: str(fd, 'seo_title', 120),
    seo_description: str(fd, 'seo_description', 300),
  };

  let lectureId = id;
  if (id) {
    (await (await db()).run(`UPDATE lectures SET ${Object.keys(row).map((k) => `${k} = @${k}`).join(', ')}, updated_at = datetime('now'),
      published_at = CASE WHEN @status = 'published' AND published_at IS NULL THEN datetime('now') ELSE published_at END WHERE id = @id`, { ...row, id }));
  } else {
    lectureId = (await (await db()).one<{ id: number }>(`INSERT INTO lectures (${Object.keys(row).join(', ')}, published_at) VALUES (${Object.keys(row).map((k) => '@' + k).join(', ')}, CASE WHEN @status = 'published' THEN datetime('now') END) RETURNING id`, row))!.id;
  }
  await recordActivity(user.id, id ? 'updated' : 'created', 'lecture', lectureId, row.title);

  await afterChange();
  const verb = st === 'published' ? 'Published' : st === 'archived' ? 'Archived' : 'Draft saved';
  return { ok: true, id: lectureId!, message: `${verb}.`, redirect: id ? undefined : `/admin/lectures/${lectureId}` };
}

export async function deleteLecture(fd: FormData) {
  const user = await requireUser();
  const id = num(fd, 'id');
  const l = (await (await db()).one('SELECT title FROM lectures WHERE id = ?', [id])) as { title: string } | undefined;
  if (!id || !l) return;
  (await (await db()).run('DELETE FROM lectures WHERE id = ?', [id]));
  await recordActivity(user.id, 'deleted', 'lecture', id, l.title);
  await afterChange();
  redirect('/admin/lectures?flash=' + encodeURIComponent('Lecture deleted. Its files remain in the media library.'));
}

export async function setStatus(fd: FormData) {
  const user = await requireUser();
  const table = String(fd.get('table'));
  if (!['lectures', 'articles', 'questions', 'research'].includes(table)) return;
  const id = num(fd, 'id');
  const st = status(fd);
  const hasPub = table !== 'research';
  (await (await db()).run(`UPDATE ${table} SET status = ?, updated_at = datetime('now') ${hasPub ? ", published_at = CASE WHEN ? = 'published' AND published_at IS NULL THEN datetime('now') ELSE published_at END" : ''} WHERE id = ?`, [...(hasPub ? [st, st, id] : [st, id])]));
  await recordActivity(user.id, st === 'published' ? 'published' : st, table.replace(/s$/, ''), id, `${table} #${id}`);
  await afterChange();
}

/* ------------------------------------------------------------------ articles */

export async function saveArticle(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = num(fd, 'id');
  const title = str(fd, 'title', 200);
  if (title.length < 2) return { ok: false, errors: { title: 'Give the article a title.' }, message: 'Please check the highlighted fields.' };
  const body = sanitizeRichText(String(fd.get('body_html') ?? ''));
  const st = status(fd);
  if (st === 'published' && stripHtml(body).length < 40) return { ok: false, errors: { body_html: 'Write a little more before publishing.' }, message: 'The article is too short to publish.' };
  const excerpt = str(fd, 'excerpt', 600) || stripHtml(body).slice(0, 220);
  const publishedAt = str(fd, 'published_at', 20);
  const row = {
    title,
    slug: await uniqueSlug('articles', str(fd, 'slug', 100) || title, id),
    subtitle: str(fd, 'subtitle', 300),
    excerpt,
    body_html: body,
    cover_media_id: await mediaId(fd, 'cover_media_id'),
    cover_caption: str(fd, 'cover_caption', 300),
    author: str(fd, 'author', 120),
    category: str(fd, 'category', 80),
    tags: tags(str(fd, 'tags', 500)),
    featured: bool(fd, 'featured'),
    is_sample: bool(fd, 'is_sample'),
    status: st,
    seo_title: str(fd, 'seo_title', 120),
    seo_description: str(fd, 'seo_description', 300),
    reading_minutes: readingMinutes(body),
    published_at: /^\d{4}-\d{2}-\d{2}$/.test(publishedAt) ? `${publishedAt} 09:00:00` : null,
  };
  let articleId = id;
  if (id) {
    (await (await db()).run(`UPDATE articles SET ${Object.keys(row).filter((k) => k !== 'published_at').map((k) => `${k} = @${k}`).join(', ')},
      published_at = COALESCE(@published_at, CASE WHEN @status = 'published' AND published_at IS NULL THEN datetime('now') ELSE published_at END),
      autosave = NULL, autosaved_at = NULL, updated_at = datetime('now') WHERE id = @id`, { ...row, id }));
  } else {
    articleId = (await (await db()).one<{ id: number }>(`INSERT INTO articles (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map((k) => k === 'published_at' ? "COALESCE(@published_at, CASE WHEN @status = 'published' THEN datetime('now') END)" : '@' + k).join(', ')}) RETURNING id`, row))!.id;
  }
  await recordActivity(user.id, id ? 'updated' : 'created', 'article', articleId, title);
  await afterChange();
  const verb = st === 'published' ? 'Published' : st === 'archived' ? 'Archived' : 'Draft saved';
  return { ok: true, id: articleId!, message: `${verb}.`, redirect: id ? undefined : `/admin/articles/${articleId}` };
}

/** Saves work-in-progress without touching the live article. */
export async function autosaveArticle(id: number, data: Record<string, string>): Promise<{ ok: boolean; at?: string }> {
  await requireUser();
  if (!id) return { ok: false };
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) clean[k] = k === 'body_html' ? sanitizeRichText(v) : plain(v, 2000);
  (await (await db()).run("UPDATE articles SET autosave = ?, autosaved_at = datetime('now') WHERE id = ?", [JSON.stringify(clean), id]));
  return { ok: true, at: new Date().toISOString() };
}

export async function discardAutosave(fd: FormData) {
  await requireUser();
  (await (await db()).run('UPDATE articles SET autosave = NULL, autosaved_at = NULL WHERE id = ?', [num(fd, 'id')]));
  revalidatePath(`/admin/articles/${num(fd, 'id')}`);
}

export async function deleteArticle(fd: FormData) {
  const user = await requireUser();
  const id = num(fd, 'id');
  const a = (await (await db()).one('SELECT title FROM articles WHERE id = ?', [id])) as { title: string } | undefined;
  if (!id || !a) return;
  (await (await db()).run('DELETE FROM articles WHERE id = ?', [id]));
  await recordActivity(user.id, 'deleted', 'article', id, a.title);
  await afterChange();
  redirect('/admin/articles?flash=' + encodeURIComponent('Article deleted.'));
}

/* ------------------------------------------------------------------ questions */

export async function saveQuestion(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = num(fd, 'id');
  const question = str(fd, 'question', 300);
  if (question.length < 5) return { ok: false, errors: { question: 'Write the question.' }, message: 'Please check the highlighted fields.' };
  const answer = sanitizeRichText(String(fd.get('answer_html') ?? ''));
  const st = status(fd);
  if (st === 'published' && stripHtml(answer).length < 20) return { ok: false, errors: { answer_html: 'Write the answer before publishing.' }, message: 'The answer is empty.' };
  const ids = (k: string) => JSON.stringify(fd.getAll(k).map(Number).filter((n) => n > 0));
  const row = {
    question,
    slug: await uniqueSlug('questions', str(fd, 'slug', 100) || question, id),
    answer_html: answer,
    category: str(fd, 'category', 80),
    tags: tags(str(fd, 'tags', 300)),
    related_article_ids: ids('related_article_ids'),
    related_lecture_ids: ids('related_lecture_ids'),
    featured: bool(fd, 'featured'),
    is_sample: bool(fd, 'is_sample'),
    sort_order: Number(fd.get('sort_order')) || 0,
    status: st,
  };
  let qid = id;
  if (id) {
    (await (await db()).run(`UPDATE questions SET ${Object.keys(row).map((k) => `${k} = @${k}`).join(', ')}, updated_at = datetime('now'),
      published_at = CASE WHEN @status = 'published' AND published_at IS NULL THEN datetime('now') ELSE published_at END WHERE id = @id`, { ...row, id }));
  } else {
    qid = (await (await db()).one<{ id: number }>(`INSERT INTO questions (${Object.keys(row).join(', ')}, published_at) VALUES (${Object.keys(row).map((k) => '@' + k).join(', ')}, CASE WHEN @status = 'published' THEN datetime('now') END) RETURNING id`, row))!.id;
  }
  await recordActivity(user.id, id ? 'updated' : 'created', 'question', qid, question);
  await afterChange();
  return { ok: true, id: qid!, message: st === 'published' ? 'Published.' : st === 'archived' ? 'Archived.' : 'Draft saved.', redirect: id ? undefined : `/admin/questions/${qid}` };
}

export async function deleteQuestion(fd: FormData) {
  const user = await requireUser();
  const id = num(fd, 'id');
  (await (await db()).run('DELETE FROM questions WHERE id = ?', [id]));
  await recordActivity(user.id, 'deleted', 'question', id, `Question #${id}`);
  await afterChange();
  redirect('/admin/questions?flash=' + encodeURIComponent('Question deleted.'));
}

/* ------------------------------------------------------------------ research */

export async function saveResearch(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = num(fd, 'id');
  const title = str(fd, 'title', 300);
  const kind = str(fd, 'kind', 40);
  const errors: Record<string, string> = {};
  if (title.length < 2) errors.title = 'Add a title.';
  if (!RESEARCH_KINDS.some((k) => k.key === kind)) errors.kind = 'Choose a type.';
  const url = str(fd, 'url', 500);
  if (url && !/^https:\/\//.test(url)) errors.url = 'Use a full https:// link.';
  if (Object.keys(errors).length) return { ok: false, errors, message: 'Please check the highlighted fields.' };
  const row = {
    kind, title, venue: str(fd, 'venue', 300), authors: str(fd, 'authors', 500), date_label: str(fd, 'date_label', 60),
    sort_date: str(fd, 'sort_date', 10), doi: str(fd, 'doi', 200), url, abstract: str(fd, 'abstract', 4000),
    pdf_media_id: await mediaId(fd, 'pdf_media_id'), status: status(fd),
  };
  let rid = id;
  if (id) (await (await db()).run(`UPDATE research SET ${Object.keys(row).map((k) => `${k} = @${k}`).join(', ')}, updated_at = datetime('now') WHERE id = @id`, { ...row, id }));
  else rid = (await (await db()).one<{ id: number }>(`INSERT INTO research (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map((k) => '@' + k).join(', ')}) RETURNING id`, row))!.id;
  await recordActivity(user.id, id ? 'updated' : 'created', 'research', rid, title);
  await afterChange();
  return { ok: true, id: rid!, message: 'Saved.', redirect: id ? undefined : `/admin/research/${rid}` };
}

export async function deleteResearch(fd: FormData) {
  const user = await requireUser();
  const id = num(fd, 'id');
  (await (await db()).run('DELETE FROM research WHERE id = ?', [id]));
  await recordActivity(user.id, 'deleted', 'research', id, `Entry #${id}`);
  await afterChange();
  redirect('/admin/research?flash=' + encodeURIComponent('Entry deleted.'));
}

/* ------------------------------------------------------------------ profile & settings */

export async function saveProfileSettings(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const fullName = str(fd, 'fullName', 120);
  if (fullName.length < 2) return { ok: false, errors: { fullName: 'Enter the full name.' }, message: 'Please check the highlighted fields.' };
  const email = str(fd, 'email', 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, errors: { email: 'Enter a valid email.' }, message: 'Please check the highlighted fields.' };
  let socials: SocialLink[] = [];
  try {
    socials = (JSON.parse(String(fd.get('socials') || '[]')) as SocialLink[])
      .map((s) => ({ label: plain(s.label, 40), handle: plain(s.handle, 120), url: plain(s.url, 300) }))
      .filter((s) => s.label && /^(https:\/\/|mailto:)/.test(s.url));
  } catch { /* ignore */ }
  const galleryIds = String(fd.get('galleryMediaIds') ?? '').split(',').map(Number).filter((n) => n > 0);
  const gallery = [...(await getMediaMany(galleryIds)).keys()].sort((x, y) => galleryIds.indexOf(x) - galleryIds.indexOf(y));
  await saveSettings({
    fullName, honorific: str(fd, 'honorific', 20), postNominals: str(fd, 'postNominals', 40), title: str(fd, 'title', 160),
    specialty: str(fd, 'specialty', 200), tagline: str(fd, 'tagline', 300), intro: str(fd, 'intro', 1200),
    bioHtml: sanitizeRichText(String(fd.get('bioHtml') ?? '')),
    philosophy: str(fd, 'philosophy', 1000).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 8),
    philosophyQuote: str(fd, 'philosophyQuote', 400), philosophySource: str(fd, 'philosophySource', 200),
    location: str(fd, 'location', 120), clinic: str(fd, 'clinic', 120), clinicUrl: str(fd, 'clinicUrl', 300),
    email, speakingEmail: str(fd, 'speakingEmail', 200), phone: str(fd, 'phone', 40), socials,
    portraitMediaId: await mediaId(fd, 'portraitMediaId'), heroMediaId: await mediaId(fd, 'heroMediaId'), aboutMediaId: await mediaId(fd, 'aboutMediaId'),
    speakingMediaId: await mediaId(fd, 'speakingMediaId'), ogMediaId: await mediaId(fd, 'ogMediaId'), galleryMediaIds: gallery,
    seoTitle: str(fd, 'seoTitle', 120), seoDescription: str(fd, 'seoDescription', 300),
    medicalDisclaimer: str(fd, 'medicalDisclaimer', 600), sampleBanner: bool(fd, 'sampleBanner') === 1,
  });
  await recordActivity(user.id, 'updated', 'profile', null, 'Profile & site settings');
  await afterChange();
  return { ok: true, message: 'Profile saved.' };
}

export async function saveProfileItem(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = num(fd, 'id');
  const section = str(fd, 'section', 40);
  const title = str(fd, 'title', 300);
  if (!PROFILE_SECTIONS.some((s) => s.key === section)) return { ok: false, message: 'Unknown section.' };
  if (title.length < 2) return { ok: false, errors: { title: 'Add a title.' }, message: 'Add a title.' };
  const url = str(fd, 'url', 300);
  const row = { section, title, organization: str(fd, 'organization', 400), location: str(fd, 'location', 200), period: str(fd, 'period', 80), description: str(fd, 'description', 2000), url: /^https:\/\//.test(url) ? url : '', highlight: bool(fd, 'highlight'), visible: fd.has('visible_present') ? bool(fd, 'visible') : 1 };
  let iid = id;
  if (id) (await (await db()).run(`UPDATE profile_items SET ${Object.keys(row).map((k) => `${k} = @${k}`).join(', ')}, updated_at = datetime('now') WHERE id = @id`, { ...row, id }));
  else {
    const max = ((await (await db()).one('SELECT COALESCE(MAX(sort_order), 0) m FROM profile_items WHERE section = ?', [section])) as { m: number }).m;
    iid = (await (await db()).one<{ id: number }>(`INSERT INTO profile_items (${Object.keys(row).join(', ')}, sort_order) VALUES (${Object.keys(row).map((k) => '@' + k).join(', ')}, @sort) RETURNING id`, { ...row, sort: max + 1 }))!.id;
  }
  await recordActivity(user.id, id ? 'updated' : 'created', 'profile item', iid, title);
  revalidatePath('/', 'layout');
  return { ok: true, id: iid!, message: id ? 'Saved.' : 'Added.' };
}

export async function deleteProfileItem(fd: FormData) {
  const user = await requireUser();
  const id = num(fd, 'id');
  (await (await db()).run('DELETE FROM profile_items WHERE id = ?', [id]));
  await recordActivity(user.id, 'deleted', 'profile item', id, `Item #${id}`);
  revalidatePath('/', 'layout');
}

export async function moveProfileItem(fd: FormData) {
  await requireUser();
  const id = num(fd, 'id');
  const dir = fd.get('dir') === 'up' ? -1 : 1;
  const item = (await (await db()).one('SELECT id, section FROM profile_items WHERE id = ?', [id])) as { id: number; section: string } | undefined;
  if (!item) return;
  const list = (await (await db()).all('SELECT id FROM profile_items WHERE section = ? ORDER BY sort_order, id', [item.section])) as { id: number }[];
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await tx(async (t) => { for (const [n, x] of list.entries()) await t.run('UPDATE profile_items SET sort_order = ? WHERE id = ?', [n + 1, x.id]); });
  revalidatePath('/', 'layout');
}

/* ------------------------------------------------------------------ media */

export async function updateMediaMeta(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const id = num(fd, 'id');
  if (!id) return { ok: false, message: 'Missing file.' };
  (await (await db()).run("UPDATE media SET title = ?, alt = ?, updated_at = datetime('now') WHERE id = ?", [str(fd, 'title', 200), str(fd, 'alt', 300), id]));
  await recordActivity(user.id, 'updated', 'media', id, str(fd, 'title', 200));
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Details saved.' };
}

export async function deleteMediaAction(fd: FormData) {
  const user = await requireUser();
  const id = num(fd, 'id');
  if (!id) return;
  const used = await mediaUsage(id);
  if (used.length && fd.get('force') !== '1') redirect('/admin/media?flash=' + encodeURIComponent('That file is still in use and was not deleted.'));
  const m = await getMedia(id);
  await deleteMedia(id);
  // Clear references so nothing points at a missing file.
  (await (await db()).run('UPDATE lectures SET cover_media_id = NULLIF(cover_media_id, ?), pdf_media_id = NULLIF(pdf_media_id, ?), pptx_media_id = NULLIF(pptx_media_id, ?), video_media_id = NULLIF(video_media_id, ?)', [id, id, id, id]));
  await recordActivity(user.id, 'deleted', 'media', id, m?.title ?? `File #${id}`);
  await afterChange();
  redirect('/admin/media?flash=' + encodeURIComponent('File deleted.'));
}

/* ------------------------------------------------------------------ inquiries */

export async function setInquiryStatus(fd: FormData) {
  await requireUser();
  const st = String(fd.get('status'));
  if (!['new', 'read', 'archived'].includes(st)) return;
  (await (await db()).run('UPDATE inquiries SET status = ? WHERE id = ?', [st, num(fd, 'id')]));
  revalidatePath('/admin', 'layout');
}

export async function deleteInquiry(fd: FormData) {
  const user = await requireUser();
  (await (await db()).run('DELETE FROM inquiries WHERE id = ?', [num(fd, 'id')]));
  await recordActivity(user.id, 'deleted', 'inquiry', num(fd, 'id'), 'Inquiry');
  revalidatePath('/admin', 'layout');
}

/* ------------------------------------------------------------------ account */

export async function changePassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const current = String(fd.get('current') ?? '');
  const next = String(fd.get('next') ?? '');
  const row = (await (await db()).one('SELECT password_hash FROM users WHERE id = ?', [user.id])) as { password_hash: string };
  if (!(await verifyPassword(current, row.password_hash))) return { ok: false, errors: { current: 'That is not your current password.' } };
  const problem = passwordProblem(next);
  if (problem) return { ok: false, errors: { next: problem } };
  if (next !== String(fd.get('confirm') ?? '')) return { ok: false, errors: { confirm: 'The two passwords do not match.' } };
  (await (await db()).run('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(next), user.id]));
  // Sign out every other device.
  await revokeOtherSessions(user.id);
  await recordActivity(user.id, 'updated', 'account', user.id, 'Password changed');
  return { ok: true, message: 'Password changed. Other devices have been signed out.' };
}

export async function createEditor(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const email = str(fd, 'email', 200).toLowerCase();
  const name = str(fd, 'name', 120);
  const password = String(fd.get('password') ?? '');
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email.';
  if (name.length < 2) errors.name = 'Enter a name.';
  const p = passwordProblem(password); if (p) errors.password = p;
  if ((await (await db()).one('SELECT 1 FROM users WHERE email = ?', [email]))) errors.email = 'That email already has an account.';
  if (Object.keys(errors).length) return { ok: false, errors };
  (await (await db()).run("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, ?, 'editor')", [email, name, await hashPassword(password)]));
  await recordActivity(owner.id, 'created', 'user', null, `Editor ${email}`);
  revalidatePath('/admin/account');
  return { ok: true, message: 'Editor account created.' };
}

export async function deleteUser(fd: FormData) {
  const owner = await requireOwner();
  const id = num(fd, 'id');
  if (id === owner.id) return;
  (await (await db()).run("DELETE FROM users WHERE id = ? AND role <> 'owner'", [id]));
  await recordActivity(owner.id, 'deleted', 'user', id, 'Editor account');
  revalidatePath('/admin/account');
}
