import 'server-only';
import { db } from './db';

type Level = 'info' | 'warn' | 'error';

function write(level: Level, event: string, data?: Record<string, unknown>) {
  const line = JSON.stringify({ t: new Date().toISOString(), level, event, ...data });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

/** Structured JSON logs on stdout, so any host can collect them. */
export const log = {
  info: (event: string, data?: Record<string, unknown>) => write('info', event, data),
  warn: (event: string, data?: Record<string, unknown>) => write('warn', event, data),
  error: (event: string, data?: Record<string, unknown>) => write('error', event, data),
};

/** Records a CMS action for the dashboard's "Recent activity". */
export async function recordActivity(userId: number | null, action: string, entity: string, entityId: number | null, label: string) {
  try {
    await (await db()).run('INSERT INTO activity (user_id, action, entity, entity_id, label) VALUES (?, ?, ?, ?, ?)',
      [userId, action, entity, entityId, label.slice(0, 200)]);
    log.info('cms_' + action, { entity, entityId, userId });
  } catch (e) {
    log.error('activity_failed', { error: String(e) });
  }
}
