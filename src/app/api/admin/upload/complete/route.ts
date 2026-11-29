import { cookies } from 'next/headers';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { finishUpload } from '../finish';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Called by the browser after a direct-to-Blob upload, to check and record the file. */
export async function POST(req: Request) {
  const user = await userFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 });
  const { url, name, replaceId } = (await req.json()) as { url?: string; name?: string; replaceId?: number };
  // Only accept files in this project's Blob store.
  if (!url || !name || !/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//.test(url)) {
    return Response.json({ error: 'Unknown upload.' }, { status: 400 });
  }
  return finishUpload(user.id, { url, originalName: name, replaceId: Number(replaceId) || undefined });
}
