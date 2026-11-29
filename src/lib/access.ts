import 'server-only';
import { getUser } from './auth';
import type { Status } from './types';

/** Published content is public; drafts and archived items are only visible to signed-in editors (preview). */
export async function canView(status: Status): Promise<{ ok: boolean; preview: boolean }> {
  if (status === 'published') return { ok: true, preview: false };
  const u = await getUser();
  return { ok: !!u, preview: !!u };
}
