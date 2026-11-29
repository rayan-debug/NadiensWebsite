import 'server-only';
import { randomBytes } from 'node:crypto';
import { open, rename, rm, stat, mkdir, readdir, copyFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import sharp from 'sharp';
import { db, UPLOAD_DIR } from './db';
import type { Media } from './types';
import { log } from './log';

export const IMAGE_WIDTHS = [480, 960, 1600, 2400];

type Kind = Media['kind'];

interface TypeRule { kind: Kind; mime: string; maxMb: number; magic: (b: Buffer) => boolean }

/** Allow-list of uploadable types. Anything else (scripts, executables, SVG, HTML) is refused. */
const TYPES: Record<string, TypeRule> = {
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
  mov: { kind: 'video', mime: 'video/quicktime', maxMb: 800, magic: (b) => b.toString('ascii', 4, 8) === 'ftyp' || b.toString('ascii', 4, 8) === 'moov' },
  webm: { kind: 'video', mime: 'video/webm', maxMb: 800, magic: (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
};

function isZip(b: Buffer) { return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04; }
function isOle(b: Buffer) { return b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])); }

export const ACCEPT = Object.keys(TYPES).map((e) => '.' + e).join(',');

export function ruleFor(filename: string): (TypeRule & { ext: string }) | null {
  const ext = path.extname(filename).slice(1).toLowerCase();
  const rule = TYPES[ext];
  return rule ? { ...rule, ext } : null;
}

export const mediaDir = (m: Pick<Media, 'stored_name'>) => path.join(UPLOAD_DIR, m.stored_name);

export class UploadError extends Error {}

/**
 * Validates a file already written to `tmpPath` and moves it into the media store.
 * If `replaceId` is given, the existing record keeps its id (so every page that
 * uses it updates) and gets a new version number for cache busting.
 */
export async function ingestFile(tmpPath: string, originalName: string, opts: { replaceId?: number; title?: string; alt?: string } = {}): Promise<Media> {
  const rule = ruleFor(originalName);
  if (!rule) throw new UploadError('This file type is not allowed.');
  const st = await stat(tmpPath);
  if (st.size === 0) throw new UploadError('The file is empty.');
  if (st.size > rule.maxMb * 1024 * 1024) throw new UploadError(`Files of this type can be up to ${rule.maxMb} MB.`);

  const fh = await open(tmpPath, 'r');
  const head = Buffer.alloc(16);
  await fh.read(head, 0, 16, 0);
  await fh.close();
  if (!rule.magic(head)) throw new UploadError('The file contents do not match its extension.');

  const existing = opts.replaceId ? (db().prepare('SELECT * FROM media WHERE id = ?').get(opts.replaceId) as Media | undefined) : undefined;
  if (opts.replaceId && !existing) throw new UploadError('The file to replace no longer exists.');
  if (existing && existing.kind !== rule.kind) throw new UploadError(`Replace a ${existing.kind} with another ${existing.kind}.`);

  const storedName = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}`;
  const dir = path.join(UPLOAD_DIR, storedName);
  await mkdir(dir, { recursive: true });
  const originalPath = path.join(dir, `original.${rule.ext}`);
  await rename(tmpPath, originalPath).catch(async () => { await copyFile(tmpPath, originalPath); await rm(tmpPath, { force: true }); });

  let width: number | null = null;
  let height: number | null = null;
  let variants: number[] = [];
  if (rule.kind === 'image') {
    try {
      ({ width, height, variants } = await makeVariants(originalPath, dir));
    } catch (e) {
      await rm(dir, { recursive: true, force: true });
      throw new UploadError('This image could not be read. Try exporting it again as JPG or PNG.');
    }
  }

  const title = opts.title ?? existing?.title ?? path.basename(originalName, path.extname(originalName)).replace(/[-_]+/g, ' ').trim();
  const safeName = originalName.replace(/[^\w.\- ]+/g, '').slice(0, 120) || `file.${rule.ext}`;

  if (existing) {
    db().prepare(
      `UPDATE media SET original_name=?, stored_name=?, mime=?, ext=?, size=?, width=?, height=?, variants=?,
       version = version + 1, updated_at = datetime('now') WHERE id = ?`,
    ).run(safeName, storedName, rule.mime, rule.ext, st.size, width, height, JSON.stringify(variants), existing.id);
    await rm(path.join(UPLOAD_DIR, existing.stored_name), { recursive: true, force: true });
    return db().prepare('SELECT * FROM media WHERE id = ?').get(existing.id) as Media;
  }

  const info = db().prepare(
    `INSERT INTO media (kind, original_name, stored_name, mime, ext, size, width, height, variants, title, alt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(rule.kind, safeName, storedName, rule.mime, rule.ext, st.size, width, height, JSON.stringify(variants), title, opts.alt ?? '');
  return db().prepare('SELECT * FROM media WHERE id = ?').get(info.lastInsertRowid) as Media;
}

/** Writes responsive WebP renditions next to the original and returns the widths made. */
async function makeVariants(src: string, dir: string) {
  const meta = await sharp(src).metadata();
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = (rotated ? meta.height : meta.width) ?? 0;
  const height = (rotated ? meta.width : meta.height) ?? 0;
  const widths = IMAGE_WIDTHS.filter((w) => w < width);
  widths.push(Math.min(width, 3200));
  const unique = [...new Set(widths)];
  for (const w of unique) {
    await sharp(src).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir, `w${w}.webp`));
  }
  return { width, height, variants: unique };
}

export async function deleteMedia(id: number) {
  const m = db().prepare('SELECT * FROM media WHERE id = ?').get(id) as Media | undefined;
  if (!m) return;
  db().prepare('DELETE FROM media WHERE id = ?').run(id);
  await rm(path.join(UPLOAD_DIR, m.stored_name), { recursive: true, force: true });
}

/** Where a media item is used, for the library and for safe deletion. */
export function mediaUsage(id: number): string[] {
  const used: string[] = [];
  const q = (sql: string, ...a: unknown[]) => db().prepare(sql).all(...a) as { title: string }[];
  for (const r of q('SELECT title FROM lectures WHERE ? IN (cover_media_id, pdf_media_id, pptx_media_id, video_media_id)', id)) used.push(`Lecture · ${r.title}`);
  for (const r of q('SELECT title FROM articles WHERE cover_media_id = ? OR body_html LIKE ?', id, `%/media/${id}/%`)) used.push(`Article · ${r.title}`);
  for (const r of q('SELECT question AS title FROM questions WHERE answer_html LIKE ?', `%/media/${id}/%`)) used.push(`Q&A · ${r.title}`);
  for (const r of q('SELECT title FROM research WHERE pdf_media_id = ?', id)) used.push(`Research · ${r.title}`);
  const settings = db().prepare("SELECT key, value FROM settings WHERE key IN ('portraitMediaId','heroMediaId','aboutMediaId','speakingMediaId','ogMediaId','galleryMediaIds')").all() as { key: string; value: string }[];
  for (const s of settings) {
    const v = JSON.parse(s.value);
    if (v === id || (Array.isArray(v) && v.includes(id))) used.push(`Profile · ${s.key.replace('MediaId', '').replace('MediaIds', '')}`);
  }
  return used;
}

/**
 * A file is public only while published content (or the profile) uses it.
 * Drafts, archived items and unused uploads stay private and are only served
 * to signed-in editors. Run after every content change.
 */
export function syncMediaVisibility() {
  const ids = new Set<number>();
  const add = (v: unknown) => { if (typeof v === 'number') ids.add(v); };
  const conn = db();
  for (const r of conn.prepare("SELECT cover_media_id a, pdf_media_id b, pptx_media_id c, video_media_id d FROM lectures WHERE status='published'").all() as Record<string, number | null>[]) Object.values(r).forEach(add);
  const bodies: string[] = [];
  for (const r of conn.prepare("SELECT cover_media_id, body_html FROM articles WHERE status='published'").all() as { cover_media_id: number | null; body_html: string }[]) { add(r.cover_media_id); bodies.push(r.body_html); }
  for (const r of conn.prepare("SELECT answer_html FROM questions WHERE status='published'").all() as { answer_html: string }[]) bodies.push(r.answer_html);
  for (const r of conn.prepare("SELECT pdf_media_id FROM research WHERE status='published'").all() as { pdf_media_id: number | null }[]) add(r.pdf_media_id);
  for (const b of bodies) for (const m of b.matchAll(/\/media\/(\d+)\//g)) ids.add(Number(m[1]));
  for (const s of conn.prepare("SELECT value FROM settings WHERE key IN ('portraitMediaId','heroMediaId','aboutMediaId','speakingMediaId','ogMediaId','galleryMediaIds')").all() as { value: string }[]) {
    const v = JSON.parse(s.value);
    if (Array.isArray(v)) v.forEach(add); else add(v);
  }
  conn.transaction(() => {
    conn.prepare("UPDATE media SET visibility = 'private'").run();
    const pub = conn.prepare("UPDATE media SET visibility = 'public' WHERE id = ?");
    for (const id of ids) pub.run(id);
  })();
}

/* ------------------------------------------------------------ URLs */

export function mediaUrl(m: Pick<Media, 'id' | 'version' | 'ext'> | null | undefined, variant?: number): string {
  if (!m) return '';
  return variant ? `/media/${m.id}/w${variant}.webp?v=${m.version}` : `/media/${m.id}/file.${m.ext}?v=${m.version}`;
}

export function bestVariant(m: Media, target: number): string {
  const vs = JSON.parse(m.variants || '[]') as number[];
  if (!vs.length) return mediaUrl(m);
  const pick = vs.find((w) => w >= target) ?? vs[vs.length - 1];
  return mediaUrl(m, pick);
}

/* ------------------------------------------------------------ PowerPoint → PDF */

let sofficePath: string | null | undefined;
async function findSoffice(): Promise<string | null> {
  if (sofficePath !== undefined) return sofficePath;
  for (const p of [process.env.SOFFICE_PATH, '/usr/bin/soffice', '/usr/local/bin/soffice', '/Applications/LibreOffice.app/Contents/MacOS/soffice']) {
    if (p) { try { await stat(p); return (sofficePath = p); } catch { /* keep looking */ } }
  }
  return (sofficePath = null);
}

/**
 * If LibreOffice is installed on the server, makes a PDF from an uploaded
 * PowerPoint so the lecture can be presented in the browser. The original
 * .pptx is never modified. Returns the new PDF media item, or null.
 */
export async function convertPresentationToPdf(media: Media): Promise<Media | null> {
  const soffice = await findSoffice();
  if (!soffice) return null;
  const src = path.join(UPLOAD_DIR, media.stored_name, `original.${media.ext}`);
  const outDir = path.join(UPLOAD_DIR, `.convert-${randomBytes(4).toString('hex')}`);
  await mkdir(outDir, { recursive: true });
  try {
    await new Promise<void>((resolve, reject) => {
      execFile(soffice, ['--headless', '--norestore', `-env:UserInstallation=file://${outDir}/profile`, '--convert-to', 'pdf', '--outdir', outDir, src], { timeout: 180_000 }, (err) => (err ? reject(err) : resolve()));
    });
    const pdf = (await readdir(outDir)).find((f) => f.endsWith('.pdf'));
    if (!pdf) return null;
    const name = media.original_name.replace(/\.[^.]+$/, '') + '.pdf';
    return await ingestFile(path.join(outDir, pdf), name, { title: `${media.title} (PDF)` });
  } catch (e) {
    log.warn('pptx_conversion_failed', { mediaId: media.id, error: String(e) });
    return null;
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
}
