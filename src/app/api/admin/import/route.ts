import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { userFromToken, SESSION_COOKIE } from '@/lib/auth';
import { importStarterContent } from '@/lib/seed';
import { recordActivity, log } from '@/lib/log';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** One-time import of the starter content (CV, lectures, photos, sample articles). */
export async function POST() {
  const user = await userFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return Response.json({ error: 'Please sign in again.' }, { status: 401 });
  try {
    const r = await importStarterContent();
    if (r.imported) { await recordActivity(user.id, 'imported', 'starter content', null, 'CV, lectures, photos and samples'); revalidatePath('/', 'layout'); }
    return Response.json(r, { status: r.imported ? 200 : 409 });
  } catch (e) {
    log.error('import_failed', { error: String(e), stack: (e as Error).stack });
    return Response.json({ error: 'The import stopped part-way: ' + String((e as Error).message) }, { status: 500 });
  }
}
