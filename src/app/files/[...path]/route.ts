import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { localPath, USE_BLOB } from '@/lib/storage';
import { TYPES } from '@/lib/media';

export const dynamic = 'force-dynamic';

/** Local development only: serves files stored on disk when Vercel Blob is not configured. */
export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  if (USE_BLOB) return new Response('Not found', { status: 404 });
  let file: string;
  try { file = localPath('/files/' + (await ctx.params).path.join('/')); } catch { return new Response('Not found', { status: 404 }); }
  let size: number;
  try { size = (await stat(file)).size; } catch { return new Response('Not found', { status: 404 }); }
  const ext = path.extname(file).slice(1).toLowerCase();
  const headers = new Headers({
    'Content-Type': ext === 'webp' ? 'image/webp' : TYPES[ext]?.mime ?? 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    ...(new URL(req.url).searchParams.has('download') ? { 'Content-Disposition': 'attachment' } : {}),
  });
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  if (m) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
    headers.set('Content-Length', String(end - start + 1));
    return new Response(Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream, { status: 206, headers });
  }
  headers.set('Content-Length', String(size));
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers });
}
