import { cookies } from 'next/headers';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { putFile, USE_BLOB } from '@/lib/storage';
import { ruleFor } from '@/lib/media';
import { finishUpload } from './finish';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** GET: tells the browser how to upload (straight to Vercel Blob, or here in local mode). */
export async function GET() {
  if (!(await userFromToken((await cookies()).get(SESSION_COOKIE)?.value))) return Response.json({ error: 'Please sign in again.' }, { status: 401 });
  return Response.json({ mode: USE_BLOB ? 'blob' : 'local' });
}

/**
 * Local mode only: receives the raw file (header X-Filename), stores it and registers it.
 * On Vercel the browser uploads directly to Blob instead (see ./token and ./complete).
 */
export async function POST(req: Request) {
  const user = await userFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 });
  if (USE_BLOB) return Response.json({ error: 'Upload directly to storage.' }, { status: 400 });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return Response.json({ error: 'Cross-site upload refused.' }, { status: 403 });
  const filename = decodeURIComponent(req.headers.get('x-filename') ?? '');
  const rule = ruleFor(filename);
  if (!filename || !rule) return Response.json({ error: 'This file type is not allowed. Use images (JPG, PNG, WebP), PDF, PowerPoint, Word or MP4/WebM video.' }, { status: 415 });
  if (Number(req.headers.get('content-length') ?? 0) > rule.maxMb * 1024 * 1024) return Response.json({ error: `Files of this type can be up to ${rule.maxMb} MB.` }, { status: 413 });
  const bytes = Buffer.from(await req.arrayBuffer());
  const url = await putFile(`uploads/${filename}`, bytes, rule.mime);
  return finishUpload(user.id, { url, originalName: filename, replaceId: Number(req.headers.get('x-replace-id') ?? 0) || undefined, bytes });
}
