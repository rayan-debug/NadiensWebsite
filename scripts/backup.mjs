// Consistent backup of the database and uploaded files.
// Usage: node scripts/backup.mjs [destination-dir]   (default ./backups)
// Schedule it daily (cron, systemd timer or your host's scheduler) and copy the
// result off the server (e.g. to S3 or Backblaze B2). Keeps the 14 newest backups.
import Database from 'better-sqlite3';
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
const DEST = path.resolve(process.argv[2] || './backups');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const target = path.join(DEST, `backup-${stamp}`);
mkdirSync(target, { recursive: true });

// SQLite online backup: safe while the site is running.
const db = new Database(path.join(DATA_DIR, 'site.db'), { readonly: true });
await db.backup(path.join(target, 'site.db'));
db.close();
cpSync(path.join(DATA_DIR, 'uploads'), path.join(target, 'uploads'), { recursive: true });

const all = readdirSync(DEST).filter((d) => d.startsWith('backup-')).sort();
for (const old of all.slice(0, Math.max(0, all.length - 14))) rmSync(path.join(DEST, old), { recursive: true, force: true });
console.log(`Backup written to ${target}`);
