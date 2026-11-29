# Dr. Nadeen Kabboura — professional website & content studio

A personal academic portfolio, lecture archive and publishing platform, with a private CMS.
It is not a clinic site and has no appointment booking.

**Public site:** home · profile · lectures (with full-screen presentation mode) · articles · Q&A · academic portfolio · contact/speaking inquiries · disclaimer · privacy.
**CMS (`/admin`):** dashboard with analytics, profile & CV sections, lectures, articles (rich text, autosave, preview), Q&A, research & publications, media library (upload progress, replace, usage tracking), inquiries inbox, account & editors.

## Stack

| | |
|---|---|
| App | Next.js 16 (App Router, server actions) · React 19 · TypeScript |
| Data | SQLite (better-sqlite3, WAL) with versioned migrations in `src/lib/db.ts` |
| Files | Stored on disk under `DATA_DIR/uploads`, served by `/media/[id]/…` with access control and range requests |
| Images | sharp → responsive WebP renditions (480 / 960 / 1600 / 2400 px) at upload |
| Editor | Tiptap (headings, lists, links, images, quotes, tables, YouTube) — sanitised server-side |
| Slides | pdf.js presenter; interactive HTML decks in `public/decks/` |
| Styling | Hand-written CSS with design tokens (`src/app/globals.css`, `src/app/admin/admin.css`) |

One server process, one data folder: simple to run, back up and move.

## Run locally

```bash
npm install
cp .env.example .env.local       # set ADMIN_EMAIL and ADMIN_PASSWORD
npm run dev                      # http://localhost:3000 — CMS at /admin
```

On first start the database is created, the owner account is made from `ADMIN_EMAIL`/`ADMIN_PASSWORD`,
and the site is seeded from `seed/` (CV, photographs, lecture files). Seeding takes about a minute.

`npm test` runs the end-to-end smoke test (29 checks: public pages, SEO tags, login, upload
validation, draft/publish/archive, file privacy, inquiries, profile edits, presentation mode).
It needs Playwright and the dev server running.

## Deploy

Any host that runs a Node 22 server **with a persistent disk**: a small VPS, Railway, Render, Fly.io…
(Serverless hosts such as Vercel need Postgres and object storage instead of SQLite and local files.)

```bash
docker build -t nk-site .
docker run -p 3000:3000 -v nk-data:/app/data \
  -e SITE_URL=https://your-domain -e ADMIN_EMAIL=… -e ADMIN_PASSWORD=… nk-site
```

Put it behind HTTPS (Caddy, Nginx or the host's proxy). Uncomment the LibreOffice line in the
Dockerfile if you want uploaded PowerPoints converted to PDF automatically.

### Backups

`npm run backup` makes a consistent copy of the database and all uploads in `./backups`
(keeps the last 14). Schedule it daily and sync `backups/` off the server.

## Security & privacy

- scrypt password hashes; random session tokens stored hashed; httpOnly, SameSite=Lax cookies; 14-day expiry.
- Login rate limiting per IP and per email; constant-time comparison.
- Every admin page, server action and admin API checks the session on the server (`requireUser`); `src/proxy.ts` is only an early redirect.
- Uploads: extension allow-list **and** file-signature check, per-type size limits, streamed to disk; SVG/HTML/executables refused.
- A file is public only while published content uses it; drafts, archived items and unused uploads are served only to signed-in editors.
- Rich text is sanitised (no scripts, styles or unknown iframes). JSON-LD is escaped.
- Visitor analytics are aggregate counts per page per day — no cookies, no IPs.
- The contact form is for professional inquiries only, warns against sharing health information, and is honeypot- and rate-limited.

## Content notes

- Profile, experience, education, licensure, speaking and teaching focus come from the International Faculty CV.
- Lectures come from the *The Majora Code* and *The Intimate Ecosystem* repositories. The Majora Code PDF was captured from the browser deck.
- Articles and Q&A are **samples** drafted from the lecture material, flagged “Sample — pending review” on the public site until edited and approved in the CMS.
- No publications are listed: the CV does not include any, and none were invented.
