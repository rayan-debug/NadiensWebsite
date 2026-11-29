// End-to-end smoke test of the public site and the CMS.
// Usage: BASE=http://localhost:3000 ADMIN_EMAIL=… ADMIN_PASSWORD=… node tests/smoke.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // uses a local or globally installed Playwright
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:3000';
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
const results = [];
const RUN = Date.now().toString(36);
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? '✔' : '✘'} ${name}${extra ? ' — ' + extra : ''}`); };

const tmp = mkdtempSync(path.join(tmpdir(), 'nk-smoke-'));
// A tiny valid PNG and PDF to upload.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGElEQVR4nGNgGAWjYBSMglEwCkbBKAAAAAD//wMAAgAAATdwBDkAAAAASUVORK5CYII=', 'base64');
writeFileSync(path.join(tmp, 'test-image.png'), png);
writeFileSync(path.join(tmp, 'test-slides.pdf'), '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 960 540]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
writeFileSync(path.join(tmp, 'evil.html'), '<script>alert(1)</script>');

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

try {
  // ---------------------------------------------------------------- starter content (database starts empty)
  {
    const setup = await browser.newContext();
    const sp = await setup.newPage();
    await sp.goto(BASE + '/admin/login');
    await sp.fill('#email', EMAIL); await sp.fill('#password', PASSWORD);
    await sp.click('button:has-text("Sign in")'); await sp.waitForURL(BASE + '/admin');
    const r = await sp.request.post(BASE + '/api/admin/import', { timeout: 300000 });
    check('starter content imported (or already present)', r.status() === 200 || r.status() === 409, `HTTP ${r.status()}`);
    await setup.close();
  }

  // ---------------------------------------------------------------- public
  for (const p of ['/', '/about', '/lectures', '/lectures/the-majora-code', '/articles', '/questions', '/contact']) {
    const r = await page.goto(BASE + p);
    check(`public ${p}`, r.status() === 200);
  }
  const og = await page.goto(BASE + '/articles/there-is-no-perfect-vulva');
  check('article has og:title & canonical', !!(await page.locator('meta[property="og:title"]').getAttribute('content')) && !!(await page.locator('link[rel=canonical]').count()));
  check('article has JSON-LD', (await page.locator('script[type="application/ld+json"]').count()) > 0);

  // lecture search filter
  await page.goto(BASE + '/lectures');
  check('lecture library lists the lectures', (await page.locator('.lecture-card').count()) >= 3);
  await page.goto(BASE + '/questions');
  await page.fill('input[type=search]', 'darker');
  check('Q&A search filters', (await page.locator('.qa-item').count()) === 1);

  // contact form: validation then success
  await page.goto(BASE + '/contact');
  await page.click('button:has-text("Send inquiry")');
  await page.waitForSelector('.form-status.err');
  check('contact form validates', true);
  await page.fill('#name', 'Test Organiser');
  await page.fill('#email', 'organiser@example.org');
  await page.fill('#organization', 'Example Congress');
  await page.fill('#message', 'We would like to invite you to speak at our 2027 congress on regenerative gynecology.');
  await page.check('input[name=consent]');
  await page.click('button:has-text("Send inquiry")');
  await page.waitForSelector('.form-status.ok');
  check('contact form submits', true);

  // admin is protected
  const adm = await page.goto(BASE + '/admin');
  check('admin redirects to login when signed out', page.url().includes('/admin/login'));

  // ---------------------------------------------------------------- login
  await page.fill('#email', EMAIL);
  await page.fill('#password', 'wrong-password-123');
  await page.click('button:has-text("Sign in")');
  await page.waitForSelector('.adm-note.danger');
  check('wrong password rejected', true);
  await page.fill('#password', PASSWORD);
  await page.click('button:has-text("Sign in")');
  await page.waitForURL(BASE + '/admin');
  check('login works', (await page.textContent('h1')).includes('Good'));

  // ---------------------------------------------------------------- upload validation
  const evil = await page.request.post(BASE + '/api/admin/upload', { headers: { 'X-Filename': 'evil.html' }, data: '<script>' });
  check('HTML upload refused', evil.status() === 415);
  const fake = await page.request.post(BASE + '/api/admin/upload', { headers: { 'X-Filename': 'fake.png' }, data: 'not really a png' });
  check('mismatched file contents refused', fake.status() === 422);

  // ---------------------------------------------------------------- article: create draft → private → publish → archive
  await page.goto(BASE + '/admin/articles/new');
  await page.fill('#title', `Smoke test article ${RUN}`);
  await page.click('.rte .ProseMirror');
  await page.keyboard.type('This is a test article written by the automated smoke test to confirm that drafting, publishing and archiving work end to end.');
  await page.click('button[name=status][value=draft]');
  await page.waitForURL(/\/admin\/articles\/\d+$/);
  const articleUrl = page.url();
  check('article draft created', true);
  const anon = await browser.newContext();
  const anonPage = await anon.newPage();
  const draftResp = await anonPage.goto(BASE + `/articles/smoke-test-article-${RUN}`);
  check('draft article hidden from public', draftResp.status() === 404);
  await page.click('button[name=status][value=published]');
  await page.waitForSelector('.toast:has-text("Published")');
  const pubResp = await anonPage.goto(BASE + `/articles/smoke-test-article-${RUN}`);
  check('published article visible to public', pubResp.status() === 200);
  await page.click('button[name=status][value=archived]');
  await page.waitForSelector('.toast:has-text("Archived")');
  check('archived article hidden again', (await anonPage.goto(BASE + `/articles/smoke-test-article-${RUN}`)).status() === 404);

  // ---------------------------------------------------------------- lecture with uploads
  await page.goto(BASE + '/admin/lectures/new');
  await page.fill('#title', `Smoke test lecture ${RUN}`);
  await page.fill('#summary', 'A lecture created by the smoke test.');
  await page.locator('.mp').nth(0).locator('input[type=file]').first().setInputFiles(path.resolve('seed/photos/portrait-white-coat.jpg'));
  await page.waitForSelector('.toast:has-text("Uploaded")');
  await page.locator('.mp').nth(1).locator('input[type=file]').first().setInputFiles(path.join(tmp, 'test-slides.pdf'));
  await page.waitForFunction(() => document.querySelectorAll('.toast').length >= 1 && document.querySelector('input[name=pdf_media_id]')?.value);
  check('cover + PDF uploaded via picker', true);
  await page.click('button[name=status][value=published]');
  await page.waitForURL(/\/admin\/lectures\/\d+$/);
  const lecturePublic = await anonPage.goto(BASE + `/lectures/smoke-test-lecture-${RUN}`);
  check('new lecture is public', lecturePublic.status() === 200);
  const pdfId = await page.inputValue('input[name=pdf_media_id]');
  check('published lecture PDF is publicly served', (await anonPage.request.get(`${BASE}/media/${pdfId}/file.pdf`)).status() === 200);
  await page.click('button[name=status][value=draft]');
  await page.waitForSelector('.toast:has-text("Draft")');
  check('unpublished lecture PDF becomes private', (await anonPage.request.get(`${BASE}/media/${pdfId}/file.pdf`)).status() === 404);

  // ---------------------------------------------------------------- inquiries arrive in the CMS
  await page.goto(BASE + '/admin/inquiries');
  check('inquiry visible in CMS', (await page.locator('text=Test Organiser').count()) > 0);

  // ---------------------------------------------------------------- profile item add
  await page.goto(BASE + '/admin/profile');
  const memberships = page.locator('section.adm-panel', { hasText: 'Memberships & associations' });
  await memberships.locator('button:has-text("+ Add")').click();
  await memberships.locator('input[name=title]').first().fill(`Smoke Test Society ${RUN}`);
  await memberships.locator('button:has-text("Add to")').click();
  await page.waitForSelector('.toast:has-text("Added")');
  await anonPage.goto(BASE + '/about');
  check('profile item appears on public profile', (await anonPage.locator(`text=Smoke Test Society ${RUN}`).count()) > 0);

  // ---------------------------------------------------------------- presentation mode
  await page.goto(BASE + '/present/tissue-specific-intimate-medicine');
  await page.waitForSelector('canvas', { timeout: 30000 });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(500);
  check('presenter advances with keyboard', page.url().includes('slide=2'));

  await anon.close();
} catch (e) {
  check('unexpected failure', false, String(e).split('\n')[0]);
} finally {
  if (errors.length) console.log('Page errors:\n' + errors.join('\n'));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
}
