export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { db } = await import('./lib/db');
  const { seedIfEmpty } = await import('./lib/seed');
  const { log } = await import('./lib/log');
  db(); // runs migrations
  try {
    await seedIfEmpty();
  } catch (e) {
    log.error('seed_failed', { error: String(e), stack: (e as Error).stack });
  }
}
