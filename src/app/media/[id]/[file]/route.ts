import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { cookies } from 'next/headers';
import { db, UPLOAD_DIR } from '@/lib/db';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import type { Media } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Serves uploaded files. Public files (used by published content) are cached hard;
 * everything else is only served to signed-in editors, with no caching.
 * Supports HTTP range requests so videos and large PDFs stream.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await ctx.params;
  const media = db().prepare('SELECT * FROM media WHERE id = ?').get(Number(id)) as Media | undefined;
  if (!media) return new Response('Not found', { status: 404 });

  const isPublic = media.visibility === 'public';
  if (!isPublic) {
    const user = userFromToken((await cookies()).get(SESSION_COOKIE)?.value);
    if (!user) return new Response('Not found', { status: 404 });
  }

  let filePath = path.join(UPLOAD_DIR, media.stored_name, `original.${media.ext}`);
  let mime = media.mime;
  const variant = /^w(\d+)\.webp$/.exec(file);
  if (variant) {
    const widths = JSON.parse(media.variants) as number[];
    if (widths.includes(Number(variant[1]))) {
      filePath = path.join(UPLOAD_DIR, media.stored_name, `w${variant[1]}.webp`);
      mime = 'image/webp';
    }
  }

  let size: number;
  try { size = (await stat(filePath)).size; } catch { return new Response('Not found', { status: 404 }); }

  const url = new URL(req.url);
  const download = url.searchParams.has('download');
  const headers = new Headers({
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': isPublic ? 'public, max-age=31536000, immutable' : 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${media.original_name.replace(/"/g, '')}"`,
  });
  if (!isPublic) headers.set('X-Robots-Tag', 'noindex');

  const range = req.headers.get('range');
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (m) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    if (!m[1]) end = size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream, { status: 206, headers });
  }

  headers.set('Content-Length', String(size));
  return new Response(Readable.toWeb(createReadStream(filePath)) as ReadableStream, { status: 200, headers });
}
