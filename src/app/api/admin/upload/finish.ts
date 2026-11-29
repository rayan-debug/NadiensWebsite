import 'server-only';
import { registerUpload, syncMediaVisibility, UploadError } from '@/lib/media';
import { summarize } from '@/lib/media-summary';
import { recordActivity, log } from '@/lib/log';

/** Validates and records an uploaded file, and answers the browser. */
export async function finishUpload(userId: number, opts: { url: string; originalName: string; replaceId?: number; bytes?: Buffer }) {
  try {
    const media = await registerUpload(opts);
    await syncMediaVisibility();
    await recordActivity(userId, opts.replaceId ? 'replaced' : 'uploaded', 'media', media.id, media.title || media.original_name);
    return Response.json({ media: summarize(media) });
  } catch (e) {
    if (e instanceof UploadError) return Response.json({ error: e.message }, { status: 422 });
    log.error('upload_failed', { error: String(e) });
    return Response.json({ error: 'The upload failed. Please try again.' }, { status: 500 });
  }
}
