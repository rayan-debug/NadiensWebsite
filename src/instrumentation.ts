export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) return;
  const { log } = await import('./lib/log');
  try {
    const { migrate } = await import('./lib/db');
    const { ensureOwner } = await import('./lib/auth');
    await migrate();
    if (await ensureOwner()) log.info('owner_account_created');
  } catch (e) {
    log.error('startup_failed', { error: String(e) });
  }
}
