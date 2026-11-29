// Copies the pdf.js worker into public/ so the presenter can load it from the site itself.
import { mkdirSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const root = dirname(require.resolve('pdfjs-dist/package.json'));
mkdirSync('public/pdfjs', { recursive: true });
copyFileSync(join(root, 'build/pdf.worker.min.mjs'), 'public/pdfjs/pdf.worker.min.mjs');
console.log('pdf.js worker copied to public/pdfjs/');
