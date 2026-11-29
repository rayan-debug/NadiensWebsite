import { createWriteStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { cookies } from 'next/headers';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ingestFile, ruleFor, UploadError, mediaUrl, syncMediaVisibility } from '@/lib/media';
import { recordActivity, log } from '@/lib/log';

export const dynamic = 'force-dynamic';

/**
 * Streams one file (raw request body) to a temp file, then validates and stores it.
 * Headers: X-Filename (URL-encoded), optional X-Replace-Id, X-Title, X-Alt.
 * The client uses XMLHttpRequest so it can show upload progress.
 */
export async function POST(req: Request) {
  const user = userFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 });

  // Same-origin check (defence in depth on top of the SameSite session cookie).
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) {
    return Response.json({ error: 'Cross-site upload refused.' }, { status: 403 });
  }

  const filename = decodeURIComponent(req.headers.get('x-filename') ?? '');
  const rule = ruleFor(filename);
  if (!filename || !rule) return Response.json({ error: 'This file type is not allowed. Use images (JPG, PNG, WebP), PDF, PowerPoint, Word or MP4/WebM video.' }, { status: 415 });
  const declared = Number(req.headers.get('content-length') ?? 0);
  const max = rule.maxMb * 1024 * 1024;
  if (declared > max) return Response.json({ error: `Files of this type can be up to ${rule.maxMb} MB.` }, { status: 413 });
  if (!req.body) return Response.json({ error: 'No file received.' }, { status: 400 });

  const dir = await mkdtemp(path.join(tmpdir(), 'nk-up-'));
  const tmp = path.join(dir, 'upload');
  try {
    let received = 0;
    const limiter = new Transform({
      transform(chunk, _enc, cb) {
        received += chunk.length;
        if (received > max) cb(new UploadError(`Files of this type can be up to ${rule.maxMb} MB.`));
        else cb(null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(req.body as never), limiter, createWriteStream(tmp));
    const replaceId = Number(req.headers.get('x-replace-id') ?? 0) || undefined;
    const media = await ingestFile(tmp, filename, {
      replaceId,
      title: req.headers.get('x-title') ? decodeURIComponent(req.headers.get('x-title')!) : undefined,
      alt: req.headers.get('x-alt') ? decodeURIComponent(req.headers.get('x-alt')!) : undefined,
    });
    syncMediaVisibility();
    recordActivity(user.id, replaceId ? 'replaced' : 'uploaded', 'media', media.id, media.title || media.original_name);
    const variants = JSON.parse(media.variants) as number[];
    return Response.json({
      media: { ...media, url: mediaUrl(media), thumb: variants.length ? mediaUrl(media, variants[0]) : null },
    });
  } catch (e) {
    if (e instanceof UploadError) return Response.json({ error: e.message }, { status: 422 });
    log.error('upload_failed', { error: String(e) });
    return Response.json({ error: 'The upload failed. Please try again.' }, { status: 500 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
