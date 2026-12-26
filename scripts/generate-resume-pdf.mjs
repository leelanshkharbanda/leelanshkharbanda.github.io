/**
 * Run after building, against a local preview of that build:
 * node scripts/generate-resume-pdf.mjs http://127.0.0.1:4321/
 * The résumé E2E test rejects stale downloads after article copy or links change.
 */
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const preview = new URL(process.argv[2] ?? 'http://127.0.0.1:4321/');
if (!['localhost', '127.0.0.1', '[::1]'].includes(preview.hostname)) {
  throw new Error('Generate the résumé PDF from a local preview of the current checkout.');
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.emulateMedia({ media: 'print', colorScheme: 'light', reducedMotion: 'reduce' });
  const response = await page.goto(new URL('/resume/', preview).href);
  if (!response?.ok()) throw new Error('The local résumé route is not available.');
  await page.evaluate(() => document.fonts.ready);
  const snapshot = await page.locator('.resume-artifact').evaluate((article) => {
    const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href');
    if (!canonical) throw new Error('The public résumé must have a canonical URL.');
    // Remove optional web notes before capture; the PDF remains a standalone résumé.
    article.querySelectorAll('[data-resume-web]').forEach((node) => node.remove());
    const anchors = Array.from(article.querySelectorAll('a[href]'));
    const links = anchors.map(
      (anchor) => anchor.getAttribute('data-resume-print-href') ?? anchor.getAttribute('href'),
    );
    anchors.forEach((anchor, index) => {
      anchor.setAttribute('href', new URL(links[index], canonical).href);
    });
    return {
      text: (article.textContent ?? '').replace(/\s+/gu, ' ').trim(),
      links,
    };
  });
  const fingerprint = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  const bytes = await page.pdf({ format: 'A4', printBackground: true, tagged: true });
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  if (pdf.getPageCount() !== 1) throw new Error('The recruiter résumé must print to one A4 page.');
  pdf.setTitle('Leelansh Kharbanda | Engineering Résumé');
  pdf.setAuthor('Leelansh Kharbanda');
  pdf.setKeywords([`resume-source-sha256:${fingerprint}`]);
  const file = new URL('../public/Leelansh-Kharbanda-Resume.pdf', import.meta.url);
  await writeFile(file, await pdf.save());
  process.stdout.write(`Wrote one-page résumé PDF: ${file.pathname}\n`);
} finally {
  await browser.close();
}
