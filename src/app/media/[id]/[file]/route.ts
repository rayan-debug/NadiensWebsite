import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { parseVariants } from '@/lib/media';
import type { Media } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Stable address for an uploaded file (/media/<id>/file.pdf, /media/<id>/w960.webp).
 * Redirects to the stored file. Files that published content does not use are
 * only resolved for signed-in editors.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await ctx.params;
  const n = Number(id);
  if (!Number.isInteger(n)) return new Response('Not found', { status: 404 });
  const media = await (await db()).one<Media>('SELECT * FROM media WHERE id = ?', [n]);
  if (!media) return new Response('Not found', { status: 404 });
  const isPublic = media.visibility === 'public';
  if (!isPublic && !(await userFromToken((await cookies()).get(SESSION_COOKIE)?.value))) return new Response('Not found', { status: 404 });

  let target = media.url;
  const variant = /^w(\d+)\.webp$/.exec(file);
  if (variant) {
    const vs = parseVariants(media);
    target = (vs.find((v) => v.w === Number(variant[1])) ?? vs.find((v) => v.w >= Number(variant[1])) ?? vs[vs.length - 1])?.url ?? media.url;
  }
  if (new URL(req.url).searchParams.has('download')) target += (target.includes('?') ? '&' : '?') + 'download=1';
  return new Response(null, {
    status: 302,
    headers: {
      Location: target.startsWith('/') ? new URL(target, req.url).toString() : target,
      'Cache-Control': isPublic ? 'public, max-age=300' : 'private, no-store',
      ...(isPublic ? {} : { 'X-Robots-Tag': 'noindex' }),
    },
  });
}
