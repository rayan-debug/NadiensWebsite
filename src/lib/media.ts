import 'server-only';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { db, tx } from './db';
import type { Media } from './types';
import { deleteFiles, putFile, readAll, readHead, sizeOf } from './storage';

export const IMAGE_WIDTHS = [480, 960, 1600, 2400];

type Kind = Media['kind'];
interface TypeRule { kind: Kind; mime: string; maxMb: number; magic: (b: Buffer) => boolean }
export interface Variant { w: number; url: string }

const isZip = (b: Buffer) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
const isOle = (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));

/** Allow-list of uploadable types. Anything else (scripts, executables, SVG, HTML) is refused. */
export const TYPES: Record<string, TypeRule> = {
  jpg: { kind: 'image', mime: 'image/jpeg', maxMb: 25, magic: (b) => b[0] === 0xff && b[1] === 0xd8 },
  jpeg: { kind: 'image', mime: 'image/jpeg', maxMb: 25, magic: (b) => b[0] === 0xff && b[1] === 0xd8 },
  png: { kind: 'image', mime: 'image/png', maxMb: 25, magic: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) },
  webp: { kind: 'image', mime: 'image/webp', maxMb: 25, magic: (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
  avif: { kind: 'image', mime: 'image/avif', maxMb: 25, magic: (b) => b.toString('ascii', 4, 8) === 'ftyp' },
  pdf: { kind: 'pdf', mime: 'application/pdf', maxMb: 150, magic: (b) => b.toString('ascii', 0, 5) === '%PDF-' },
  pptx: { kind: 'presentation', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', maxMb: 300, magic: isZip },
  ppt: { kind: 'presentation', mime: 'application/vnd.ms-powerpoint', maxMb: 300, magic: isOle },
  key: { kind: 'presentation', mime: 'application/vnd.apple.keynote', maxMb: 300, magic: isZip },
  docx: { kind: 'document', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', maxMb: 50, magic: isZip },
  doc: { kind: 'document', mime: 'application/msword', maxMb: 50, magic: isOle },
  mp4: { kind: 'video', mime: 'video/mp4', maxMb: 800, magic: (b) => b.toString('ascii', 4, 8) === 'ftyp' },
  mov: { kind: 'video', mime: 'video/quicktime', maxMb: 800, magic: (b) => ['ftyp', 'moov', 'wide'].includes(b.toString('ascii', 4, 8)) },
  webm: { kind: 'video', mime: 'video/webm', maxMb: 800, magic: (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
};

export function ruleFor(filename: string): (TypeRule & { ext: string }) | null {
  const ext = path.extname(filename).slice(1).toLowerCase();
  const rule = TYPES[ext];
  return rule ? { ...rule, ext } : null;
}

export class UploadError extends Error {}

export function parseVariants(m: Pick<Media, 'variants'>): Variant[] {
  try { return (JSON.parse(m.variants || '[]') as Variant[]).filter((v) => v && v.url); } catch { return []; }
}

const safeName = (n: string, ext: string) => n.replace(/[^\w.\- ]+/g, '').slice(0, 120) || `file.${ext}`;

/**
 * Registers a file that has already been uploaded to storage (directly from
 * the browser, or by the server). Checks its real type and size, makes WebP
 * renditions for images, and records it. When `replaceId` is given, the
 * existing record keeps its id so every page using it updates.
 * If anything is wrong, the uploaded file is deleted again.
 */
export async function registerUpload(opts: { url: string; originalName: string; replaceId?: number; title?: string; alt?: string; bytes?: Buffer }): Promise<Media> {
  const { url, originalName } = opts;
  const rule = ruleFor(originalName);
  const fail = async (msg: string): Promise<never> => { await deleteFiles([url]); throw new UploadError(msg); };
  if (!rule) return fail('This file type is not allowed.');

  const size = opts.bytes?.length ?? (await sizeOf(url));
  if (!size) return fail('The file is empty.');
  if (size > rule.maxMb * 1024 * 1024) return fail(`Files of this type can be up to ${rule.maxMb} MB.`);
  const head = opts.bytes ? opts.bytes.subarray(0, 16) : await readHead(url);
  if (!rule.magic(head)) return fail('The file contents do not match its extension.');

  const q = await db();
  const existing = opts.replaceId ? await q.one<Media>('SELECT * FROM media WHERE id = ?', [opts.replaceId]) : null;
  if (opts.replaceId && !existing) return fail('The file to replace no longer exists.');
  if (existing && existing.kind !== rule.kind) return fail(`Replace a ${existing.kind} with another ${existing.kind}.`);

  const key = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
  let width: number | null = null;
  let height: number | null = null;
  let variants: Variant[] = [];
  if (rule.kind === 'image') {
    try {
      const bytes = opts.bytes ?? (await readAll(url));
      ({ width, height, variants } = await makeVariants(bytes, key));
    } catch {
      return fail('This image could not be read. Try exporting it again as JPG or PNG.');
    }
  }

  const title = opts.title ?? existing?.title ?? path.basename(originalName, path.extname(originalName)).replace(/[-_]+/g, ' ').trim();
  const name = safeName(originalName, rule.ext);

  if (existing) {
    await q.run(
      `UPDATE media SET original_name=?, storage_key=?, url=?, mime=?, ext=?, size=?, width=?, height=?, variants=?,
       version = version + 1, updated_at = datetime('now') WHERE id = ?`,
      [name, key, url, rule.mime, rule.ext, size, width, height, JSON.stringify(variants), existing.id],
    );
    await deleteFiles([existing.url, ...parseVariants(existing).map((v) => v.url)]);
    return (await q.one<Media>('SELECT * FROM media WHERE id = ?', [existing.id]))!;
  }
  return (await q.one<Media>(
    `INSERT INTO media (kind, original_name, storage_key, url, mime, ext, size, width, height, variants, title, alt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    [rule.kind, name, key, url, rule.mime, rule.ext, size, width, height, JSON.stringify(variants), title, opts.alt ?? ''],
  ))!;
}

/** Stores server-side bytes (used by the starter-content import) and registers them. */
export async function ingestBuffer(bytes: Buffer, originalName: string, opts: { title?: string; alt?: string } = {}): Promise<Media> {
  const rule = ruleFor(originalName);
  if (!rule) throw new UploadError('This file type is not allowed.');
  const url = await putFile(`media/${originalName}`, bytes, rule.mime);
  return registerUpload({ url, originalName, bytes, ...opts });
}

/** Responsive WebP renditions, stored next to the original. */
async function makeVariants(src: Buffer, key: string) {
  const meta = await sharp(src).metadata();
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = (rotated ? meta.height : meta.width) ?? 0;
  const height = (rotated ? meta.width : meta.height) ?? 0;
  const widths = [...new Set([...IMAGE_WIDTHS.filter((w) => w < width), Math.min(width, 3200)])];
  const variants: Variant[] = [];
  for (const w of widths) {
    const out = await sharp(src).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    variants.push({ w, url: await putFile(`media/${key}/w${w}.webp`, out, 'image/webp') });
  }
  return { width, height, variants };
}

export async function deleteMedia(id: number) {
  const q = await db();
  const m = await q.one<Media>('SELECT * FROM media WHERE id = ?', [id]);
  if (!m) return;
  await q.run('DELETE FROM media WHERE id = ?', [id]);
  await deleteFiles([m.url, ...parseVariants(m).map((v) => v.url)]);
}

/** Where a media item is used, for the library and for safe deletion. */
export async function mediaUsage(id: number): Promise<string[]> {
  const q = await db();
  const used: string[] = [];
  const like = `%/media/${id}/%`;
  for (const r of await q.all<{ title: string }>('SELECT title FROM lectures WHERE ? IN (cover_media_id, pdf_media_id, pptx_media_id, video_media_id)', [id])) used.push(`Lecture · ${r.title}`);
  for (const r of await q.all<{ title: string }>('SELECT title FROM articles WHERE cover_media_id = ? OR body_html LIKE ?', [id, like])) used.push(`Article · ${r.title}`);
  for (const r of await q.all<{ title: string }>('SELECT question AS title FROM questions WHERE answer_html LIKE ?', [like])) used.push(`Q&A · ${r.title}`);
  for (const r of await q.all<{ title: string }>('SELECT title FROM research WHERE pdf_media_id = ?', [id])) used.push(`Research · ${r.title}`);
  for (const s of await q.all<{ key: string; value: string }>(`SELECT key, value FROM settings WHERE key IN (${SETTING_MEDIA_KEYS.map(() => '?').join(',')})`, SETTING_MEDIA_KEYS)) {
    const v = JSON.parse(s.value);
    if (v === id || (Array.isArray(v) && v.includes(id))) used.push(`Profile · ${s.key.replace(/MediaIds?$/, '')}`);
  }
  return used;
}

const SETTING_MEDIA_KEYS = ['portraitMediaId', 'heroMediaId', 'aboutMediaId', 'speakingMediaId', 'ogMediaId', 'galleryMediaIds'];

/**
 * A file is listed publicly only while published content (or the profile) uses
 * it. Drafts, archived items and unused uploads are only served through
 * /media to signed-in editors. Run after every content change.
 */
export async function syncMediaVisibility() {
  const q = await db();
  const ids = new Set<number>();
  const add = (v: unknown) => { if (typeof v === 'number' && v > 0) ids.add(v); };
  for (const r of await q.all<Record<string, number | null>>("SELECT cover_media_id a, pdf_media_id b, pptx_media_id c, video_media_id d FROM lectures WHERE status='published'")) Object.values(r).forEach(add);
  const bodies: string[] = [];
  for (const r of await q.all<{ cover_media_id: number | null; body_html: string }>("SELECT cover_media_id, body_html FROM articles WHERE status='published'")) { add(r.cover_media_id); bodies.push(r.body_html); }
  for (const r of await q.all<{ answer_html: string }>("SELECT answer_html FROM questions WHERE status='published'")) bodies.push(r.answer_html);
  for (const r of await q.all<{ pdf_media_id: number | null }>("SELECT pdf_media_id FROM research WHERE status='published'")) add(r.pdf_media_id);
  for (const b of bodies) for (const m of b.matchAll(/\/media\/(\d+)\//g)) ids.add(Number(m[1]));
  for (const s of await q.all<{ value: string }>(`SELECT value FROM settings WHERE key IN (${SETTING_MEDIA_KEYS.map(() => '?').join(',')})`, SETTING_MEDIA_KEYS)) {
    const v = JSON.parse(s.value);
    if (Array.isArray(v)) v.forEach(add); else add(v);
  }
  await tx(async (t) => {
    await t.run("UPDATE media SET visibility = 'private' WHERE visibility <> 'private'");
    if (ids.size) await t.run(`UPDATE media SET visibility = 'public' WHERE id IN (${[...ids].map(() => '?').join(',')})`, [...ids]);
  });
}

/** Best rendition at or above `target` px wide. */
export function bestVariant(m: Media, target: number): string {
  const vs = parseVariants(m);
  if (!vs.length) return m.url;
  return (vs.find((v) => v.w >= target) ?? vs[vs.length - 1]).url;
}
