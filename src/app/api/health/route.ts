import { db } from '@/lib/db';
import { USE_BLOB } from '@/lib/storage';

export const dynamic = 'force-dynamic';

/**
 * Public status check for setup and troubleshooting. Returns only yes/no
 * checks and counts — never connection strings, tokens or personal data.
 */
export async function GET() {
  const out: Record<string, unknown> = {
    database: { configured: !!(process.env.DATABASE_URL || process.env.POSTGRES_URL), connected: false },
    storage: { blobConnected: USE_BLOB, onVercel: !!process.env.VERCEL },
    adminAccountConfigured: !!(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD),
    adminEmailSet: !!process.env.ADMIN_EMAIL?.trim(),
    adminPasswordSet: !!process.env.ADMIN_PASSWORD,
    siteUrl: process.env.SITE_URL || null,
  };
  try {
    const q = await db();
    const c = await q.one<Record<string, number>>(`SELECT
      (SELECT COUNT(*) FROM schema_migrations) AS migrations,
      (SELECT COUNT(*) FROM users) AS accounts,
      (SELECT COUNT(*) FROM settings WHERE key = 'fullName') AS profile,
      (SELECT COUNT(*) FROM media) AS media,
      (SELECT COUNT(*) FROM profile_items) AS profile_items,
      (SELECT COUNT(*) FROM lectures) AS lectures,
      (SELECT COUNT(*) FROM articles) AS articles,
      (SELECT COUNT(*) FROM questions) AS questions`);
    out.database = { ...(out.database as object), connected: true, migrations: c?.migrations, accounts: c?.accounts };
    out.content = { imported: !!c?.profile, media: c?.media, profileItems: c?.profile_items, lectures: c?.lectures, articles: c?.articles, questions: c?.questions };
  } catch (e) {
    out.database = { ...(out.database as object), connected: false, error: String((e as Error).message).replace(/postgres(ql)?:\/\/\S+/gi, '[hidden]').slice(0, 200) };
  }
  return Response.json(out, { headers: { 'Cache-Control': 'no-store' } });
}
