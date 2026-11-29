import 'server-only';
import { Pool, types, type PoolClient } from 'pg';

/*
 * Postgres access (Neon on Vercel, any Postgres locally).
 *
 * Queries are written with `?` placeholders or `@name` parameters and converted
 * to Postgres `$n` placeholders here. Timestamps are stored as UTC
 * `timestamp(0)` and returned as "YYYY-MM-DD HH:MM:SS" strings; counts are
 * returned as numbers.
 */

types.setTypeParser(1114, (v) => v); // timestamp → string
types.setTypeParser(1184, (v) => v); // timestamptz → string
types.setTypeParser(1082, (v) => v); // date → string
types.setTypeParser(20, (v) => Number(v)); // bigint (COUNT, SUM) → number

/** SQL for "now" in UTC, whole seconds. */
export const NOW = "(now() at time zone 'utc')::timestamp(0)";

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';

type G = typeof globalThis & { __nkPool?: Pool; __nkMigrated?: Promise<void> };
const g = globalThis as G;

function pool(): Pool {
  if (!connectionString) throw new Error('DATABASE_URL is not set. Add a Postgres database (e.g. Neon from the Vercel Storage tab).');
  if (!g.__nkPool) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
    g.__nkPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 10_000,
      ssl: local || /sslmode=disable/.test(connectionString) ? undefined : { rejectUnauthorized: false },
    });
  }
  return g.__nkPool;
}

type Params = unknown[] | Record<string, unknown> | undefined;

/** Converts `?` / `@name` placeholders and `datetime('now')` into Postgres syntax. */
function prepare(sql: string, params: Params): { text: string; values: unknown[] } {
  sql = sql.replace(/datetime\('now'\)/g, NOW);
  if (!params) return { text: sql, values: [] };
  if (Array.isArray(params)) {
    let i = 0;
    return { text: sql.replace(/\?/g, () => `$${++i}`), values: params };
  }
  const names: string[] = [];
  const text = sql.replace(/@([a-zA-Z_][a-zA-Z0-9_]*)/g, (_, name: string) => {
    let i = names.indexOf(name);
    if (i === -1) { names.push(name); i = names.length - 1; }
    return `$${i + 1}`;
  });
  return { text, values: names.map((n) => (params[n] === undefined ? null : params[n])) };
}

export interface Q {
  all<T = Record<string, unknown>>(sql: string, params?: Params): Promise<T[]>;
  one<T = Record<string, unknown>>(sql: string, params?: Params): Promise<T | null>;
  run(sql: string, params?: Params): Promise<number>;
}

function makeQ(client: Pool | PoolClient): Q {
  return {
    async all<T>(sql: string, params?: Params) {
      const { text, values } = prepare(sql, params);
      return (await client.query(text, values)).rows as T[];
    },
    async one<T>(sql: string, params?: Params) {
      const { text, values } = prepare(sql, params);
      return ((await client.query(text, values)).rows[0] as T) ?? null;
    },
    async run(sql: string, params?: Params) {
      const { text, values } = prepare(sql, params);
      return (await client.query(text, values)).rowCount ?? 0;
    },
  };
}

/** The shared query helper. Runs migrations once per server instance. */
export async function db(): Promise<Q> {
  await migrate();
  return makeQ(pool());
}

/** Runs `fn` inside a transaction. */
export async function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  await migrate();
  const client = await pool().connect();
  try {
    await client.query('BEGIN');
    const out = await fn(makeQ(client));
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/* ------------------------------------------------------------------ migrations */

const TS = `timestamp(0) NOT NULL DEFAULT ${NOW}`;

/** Ordered, append-only. Never edit one that has shipped; add a new one. */
const MIGRATIONS: string[] = [
  /* 001 — initial schema */ `
  CREATE TABLE users (
    id serial PRIMARY KEY,
    email text NOT NULL UNIQUE,
    name text NOT NULL,
    password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'editor' CHECK (role IN ('owner','editor')),
    created_at ${TS},
    last_login_at timestamp(0)
  );
  CREATE TABLE sessions (
    id text PRIMARY KEY,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at timestamp(0) NOT NULL,
    created_at ${TS},
    ip text,
    user_agent text
  );
  CREATE INDEX sessions_user ON sessions(user_id);
  CREATE TABLE login_attempts (
    id serial PRIMARY KEY,
    key text NOT NULL,
    at ${TS}
  );
  CREATE INDEX login_attempts_key ON login_attempts(key, at);
  CREATE TABLE settings (key text PRIMARY KEY, value text NOT NULL);
  CREATE TABLE media (
    id serial PRIMARY KEY,
    kind text NOT NULL CHECK (kind IN ('image','pdf','presentation','document','video')),
    original_name text NOT NULL,
    storage_key text NOT NULL,
    url text NOT NULL,
    mime text NOT NULL,
    ext text NOT NULL,
    size bigint NOT NULL,
    width integer,
    height integer,
    variants text NOT NULL DEFAULT '[]',
    title text NOT NULL DEFAULT '',
    alt text NOT NULL DEFAULT '',
    version integer NOT NULL DEFAULT 1,
    visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('public','private')),
    created_at ${TS},
    updated_at ${TS}
  );
  CREATE TABLE profile_items (
    id serial PRIMARY KEY,
    section text NOT NULL,
    title text NOT NULL,
    organization text NOT NULL DEFAULT '',
    location text NOT NULL DEFAULT '',
    period text NOT NULL DEFAULT '',
    description text NOT NULL DEFAULT '',
    url text NOT NULL DEFAULT '',
    sort_order integer NOT NULL DEFAULT 0,
    highlight integer NOT NULL DEFAULT 0,
    visible integer NOT NULL DEFAULT 1,
    created_at ${TS},
    updated_at ${TS}
  );
  CREATE INDEX profile_items_section ON profile_items(section, sort_order);
  CREATE TABLE lectures (
    id serial PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    subtitle text NOT NULL DEFAULT '',
    summary text NOT NULL DEFAULT '',
    description_html text NOT NULL DEFAULT '',
    event_name text NOT NULL DEFAULT '',
    event_date text NOT NULL DEFAULT '',
    event_date_label text NOT NULL DEFAULT '',
    location text NOT NULL DEFAULT '',
    topic text NOT NULL DEFAULT '',
    tags text NOT NULL DEFAULT '',
    audience text NOT NULL DEFAULT '',
    duration text NOT NULL DEFAULT '',
    slide_count integer,
    cover_media_id integer REFERENCES media(id) ON DELETE SET NULL,
    pdf_media_id integer REFERENCES media(id) ON DELETE SET NULL,
    pptx_media_id integer REFERENCES media(id) ON DELETE SET NULL,
    video_media_id integer REFERENCES media(id) ON DELETE SET NULL,
    video_url text NOT NULL DEFAULT '',
    deck_url text NOT NULL DEFAULT '',
    resources text NOT NULL DEFAULT '[]',
    featured integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
    seo_title text NOT NULL DEFAULT '',
    seo_description text NOT NULL DEFAULT '',
    published_at timestamp(0),
    created_at ${TS},
    updated_at ${TS}
  );
  CREATE TABLE articles (
    id serial PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    subtitle text NOT NULL DEFAULT '',
    excerpt text NOT NULL DEFAULT '',
    body_html text NOT NULL DEFAULT '',
    cover_media_id integer REFERENCES media(id) ON DELETE SET NULL,
    cover_caption text NOT NULL DEFAULT '',
    author text NOT NULL DEFAULT '',
    category text NOT NULL DEFAULT '',
    tags text NOT NULL DEFAULT '',
    featured integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
    is_sample integer NOT NULL DEFAULT 0,
    seo_title text NOT NULL DEFAULT '',
    seo_description text NOT NULL DEFAULT '',
    reading_minutes integer NOT NULL DEFAULT 1,
    autosave text,
    autosaved_at timestamp(0),
    published_at timestamp(0),
    created_at ${TS},
    updated_at ${TS}
  );
  CREATE TABLE questions (
    id serial PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    question text NOT NULL,
    answer_html text NOT NULL DEFAULT '',
    category text NOT NULL DEFAULT '',
    tags text NOT NULL DEFAULT '',
    related_article_ids text NOT NULL DEFAULT '[]',
    related_lecture_ids text NOT NULL DEFAULT '[]',
    featured integer NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
    is_sample integer NOT NULL DEFAULT 0,
    sort_order integer NOT NULL DEFAULT 0,
    published_at timestamp(0),
    created_at ${TS},
    updated_at ${TS}
  );
  CREATE TABLE research (
    id serial PRIMARY KEY,
    kind text NOT NULL,
    title text NOT NULL,
    venue text NOT NULL DEFAULT '',
    authors text NOT NULL DEFAULT '',
    date_label text NOT NULL DEFAULT '',
    sort_date text NOT NULL DEFAULT '',
    doi text NOT NULL DEFAULT '',
    url text NOT NULL DEFAULT '',
    abstract text NOT NULL DEFAULT '',
    pdf_media_id integer REFERENCES media(id) ON DELETE SET NULL,
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
    created_at ${TS},
    updated_at ${TS}
  );
  CREATE TABLE inquiries (
    id serial PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL,
    organization text NOT NULL DEFAULT '',
    topic text NOT NULL DEFAULT '',
    event_date text NOT NULL DEFAULT '',
    message text NOT NULL,
    status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','archived')),
    created_at ${TS}
  );
  CREATE TABLE activity (
    id serial PRIMARY KEY,
    user_id integer REFERENCES users(id) ON DELETE SET NULL,
    action text NOT NULL,
    entity text NOT NULL,
    entity_id integer,
    label text NOT NULL DEFAULT '',
    at ${TS}
  );
  CREATE TABLE page_views (
    day text NOT NULL,
    path text NOT NULL,
    views integer NOT NULL DEFAULT 0,
    PRIMARY KEY (day, path)
  );
  `,
];

async function runMigrations() {
  const client = await pool().connect();
  try {
    // One instance migrates at a time, even when several start together.
    await client.query('SELECT pg_advisory_lock(727274)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await client.query('SELECT version FROM schema_migrations')).rows.map((r) => r.version as number));
    for (let i = 0; i < MIGRATIONS.length; i++) {
      if (done.has(i + 1)) continue;
      await client.query('BEGIN');
      try {
        await client.query(MIGRATIONS[i]);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [i + 1]);
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(727274)').catch(() => {});
    client.release();
  }
}

export function migrate(): Promise<void> {
  if (!g.__nkMigrated) g.__nkMigrated = runMigrations().catch((e) => { g.__nkMigrated = undefined; throw e; });
  return g.__nkMigrated;
}
