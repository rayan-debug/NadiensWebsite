import 'server-only';
import { put, del } from '@vercel/blob';
import { mkdir, readFile, rm, writeFile, open } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

/*
 * File storage. On Vercel: Vercel Blob (set automatically when a Blob store is
 * connected to the project). Locally, without a Blob token: files under
 * DATA_DIR/files, served by /files/[...path].
 *
 * Every stored file gets a random, unguessable name. Whether a file is listed
 * on the public site is decided by the database (see media.ts), not by storage.
 */

export const USE_BLOB = !!process.env.BLOB_READ_WRITE_TOKEN;
const LOCAL_DIR = path.join(path.resolve(process.env.DATA_DIR || './data'), 'files');

const rand = () => randomBytes(8).toString('hex');

/** Stores bytes and returns the public URL. `key` is a readable path such as "media/42/w960.webp". */
export async function putFile(key: string, body: Buffer, contentType: string): Promise<string> {
  const clean = key.replace(/[^\w./-]+/g, '-');
  if (USE_BLOB) {
    try {
      const res = await put(clean, body, { access: 'public', contentType, addRandomSuffix: true, cacheControlMaxAge: 31536000 });
      return res.url;
    } catch (e) {
      const msg = String((e as Error).message || e);
      if (/private/i.test(msg)) throw new Error('The Vercel Blob store is set to Private. Create a new Blob store with Public access and connect it to this project.');
      throw new Error(`Vercel Blob refused the file: ${msg}`);
    }
  }
  if (process.env.VERCEL) {
    throw new Error('File storage is not connected. In Vercel, open Storage, create a Blob store (Public access), connect it to this project, then redeploy.');
  }
  const dir = path.dirname(clean);
  const name = `${path.basename(clean, path.extname(clean))}-${rand()}${path.extname(clean)}`;
  const rel = path.posix.join(dir, name);
  await mkdir(path.join(LOCAL_DIR, dir), { recursive: true });
  await writeFile(path.join(LOCAL_DIR, rel), body);
  return `/files/${rel}`;
}

export async function deleteFiles(urls: string[]) {
  const list = urls.filter(Boolean);
  if (!list.length) return;
  if (USE_BLOB) {
    await del(list.filter((u) => u.startsWith('https://'))).catch(() => {});
    return;
  }
  for (const u of list) if (u.startsWith('/files/')) await rm(localPath(u), { force: true });
}

export function localPath(url: string): string {
  const rel = decodeURIComponent(url.replace(/^\/files\//, '').split('?')[0]);
  const p = path.join(LOCAL_DIR, rel);
  if (!p.startsWith(LOCAL_DIR + path.sep)) throw new Error('Invalid path');
  return p;
}

function absolute(url: string): string {
  if (url.startsWith('http')) return url;
  throw new Error('Not a remote URL');
}

/** First `n` bytes of a stored file (used to check its real type). */
export async function readHead(url: string, n = 16): Promise<Buffer> {
  if (url.startsWith('/files/')) {
    const fh = await open(localPath(url), 'r');
    try { const b = Buffer.alloc(n); await fh.read(b, 0, n, 0); return b; } finally { await fh.close(); }
  }
  const res = await fetch(absolute(url), { headers: { Range: `bytes=0-${n - 1}` } });
  if (!res.ok) throw new Error(`Could not read the uploaded file (${res.status}).`);
  return Buffer.from(await res.arrayBuffer()).subarray(0, n);
}

/** Whole file (images only — they are small). */
export async function readAll(url: string): Promise<Buffer> {
  if (url.startsWith('/files/')) return readFile(localPath(url));
  const res = await fetch(absolute(url));
  if (!res.ok) throw new Error(`Could not read the uploaded file (${res.status}).`);
  return Buffer.from(await res.arrayBuffer());
}

/** Size in bytes of a stored file. */
export async function sizeOf(url: string): Promise<number> {
  if (url.startsWith('/files/')) {
    const fh = await open(localPath(url), 'r');
    try { return (await fh.stat()).size; } finally { await fh.close(); }
  }
  const res = await fetch(absolute(url), { method: 'HEAD' });
  return Number(res.headers.get('content-length') || 0);
}

/** Saves a browser upload in local mode (raw request body already on disk is not needed: we receive bytes). */
export async function putLocalUpload(originalName: string, body: Buffer, contentType: string): Promise<string> {
  return putFile(`uploads/${originalName}`, body, contentType);
}
