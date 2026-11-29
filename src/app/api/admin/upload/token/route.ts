import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { cookies } from 'next/headers';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ruleFor, TYPES } from '@/lib/media';

export const dynamic = 'force-dynamic';

/**
 * Issues a short-lived token so the browser can upload one file straight to
 * Vercel Blob (no size limit from the serverless function). Only signed-in
 * editors get one, and only for allowed file types and sizes.
 */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  if (body.type === 'blob.generate-client-token' && !(await userFromToken((await cookies()).get(SESSION_COOKIE)?.value))) {
    return Response.json({ error: 'Please sign in again.' }, { status: 401 });
  }
  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const rule = ruleFor(pathname);
        if (!rule) throw new Error('This file type is not allowed.');
        return {
          allowedContentTypes: [...new Set(Object.values(TYPES).map((t) => t.mime)), 'application/octet-stream'],
          maximumSizeInBytes: rule.maxMb * 1024 * 1024,
          addRandomSuffix: true,
          cacheControlMaxAge: 31536000,
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
