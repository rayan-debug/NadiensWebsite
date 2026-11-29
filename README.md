# Dr. Nadeen Kabboura — professional website & content studio

A personal academic portfolio, lecture archive and publishing platform, with a private CMS.
It is not a clinic site and has no appointment booking.

**Public site:** home · profile · lectures (with full-screen presentation mode) · articles · Q&A · academic portfolio · contact/speaking inquiries · disclaimer · privacy.
**CMS (`/admin`):** dashboard with analytics, profile & CV sections, lectures, articles (rich text, autosave, preview), Q&A, research & publications, media library (upload progress, replace, usage tracking), inquiries inbox, account & editors.

## Stack

| | |
|---|---|
| App | Next.js 16 (App Router, server actions) · React 19 · TypeScript |
| Database | Postgres (Neon on Vercel) with versioned migrations in `src/lib/db.ts`, applied automatically on start |
| Files | Vercel Blob — uploaded straight from the browser, so large PowerPoints and videos work. Locally, files go to `DATA_DIR/files` |
| Images | sharp → responsive WebP renditions (480 / 960 / 1600 / 2400 px) at upload |
| Editor | Tiptap (headings, lists, links, images, quotes, tables, YouTube) — sanitised server-side |
| Slides | pdf.js presenter; interactive HTML decks in `public/decks/` |
| Styling | Hand-written CSS with design tokens (`src/app/globals.css`, `src/app/admin/admin.css`) |

## Deploy on Vercel

1. **Import** this repository in Vercel (framework: Next.js, no build settings to change).
2. In the project, open **Storage** and add:
   - **Neon (Postgres)** — sets `DATABASE_URL`.
   - **Blob** — choose **Public** access — sets `BLOB_READ_WRITE_TOKEN`.
3. In **Settings → Environment Variables** add `SITE_URL` (e.g. `https://your-project.vercel.app`, later the real domain), `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters).
4. **Redeploy** so the new variables apply. On first start the tables are created and the owner account is made.
5. Sign in at `/admin` and click **Import starter content** (about a minute). Then change the password under *Account & security*.

Backups: Neon keeps point-in-time history (restore from the Neon console); Blob files are stored redundantly by Vercel.

## Run locally

```bash
npm install
cp .env.example .env.local    # set DATABASE_URL to any Postgres, plus ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                   # http://localhost:3000 — CMS at /admin
```

Without `BLOB_READ_WRITE_TOKEN`, uploads are stored on disk under `DATA_DIR`.

`npm test` runs the end-to-end smoke test (30 checks: starter import, public pages, SEO tags, login,
upload validation, draft/publish/archive, file privacy, inquiries, profile edits, presentation mode).
It needs Playwright and a running server.

## Security & privacy

- scrypt password hashes; random session tokens stored hashed; httpOnly, SameSite=Lax cookies; 14-day expiry.
- Login rate limiting per IP and per email; constant-time comparison.
- Every admin page, server action and admin API checks the session on the server (`requireUser`); `src/proxy.ts` is only an early redirect.
- Uploads: short-lived upload tokens only for signed-in editors, extension allow-list **and** file-signature check after upload (rejected files are deleted), per-type size limits; SVG/HTML/executables refused.
- Stored files get random, unguessable names. A file is listed and resolved through `/media/…` only while published content uses it; drafts, archived items and unused uploads resolve only for signed-in editors.
- Rich text is sanitised (no scripts, styles or unknown iframes). JSON-LD is escaped.
- Visitor analytics are aggregate counts per page per day — no cookies, no IPs.
- The contact form is for professional inquiries only, warns against sharing health information, and is honeypot- and rate-limited.

## Content notes

- Profile, experience, education, licensure, speaking and teaching focus come from the International Faculty CV.
- Lectures come from the *The Majora Code* and *The Intimate Ecosystem* repositories. The Majora Code PDF was captured from the browser deck.
- PowerPoint files are offered as downloads; presentation mode uses the PDF, so upload both.
- Articles and Q&A are **samples** drafted from the lecture material, flagged “Sample — pending review” on the public site until edited and approved in the CMS.
- No publications are listed: the CV does not include any, and none were invented.
