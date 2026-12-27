/**
 * Run after building, against a local preview of that build:
 * node scripts/generate-resume-pdf.mjs http://127.0.0.1:4321/
 * The résumé E2E test rejects stale downloads after article copy or links change.
 */
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const preview = new URL(process.argv[2] ?? 'http://127.0.0.1:4321/');
const outputFlag = process.argv.indexOf('--standalone-output');
const standalone = outputFlag !== -1;
const output = standalone ? process.argv[outputFlag + 1] : null;
if (standalone && (!output || !isAbsolute(output) || !output.endsWith('.pdf'))) {
  throw new Error('Pass a new absolute PDF path after --standalone-output.');
}
// No private coursework source links or undeployed case-page targets in the
// standalone handout. The website artifact still links all public case pages.
const standalonePlainTitles = standalone
  ? ['cmos-standard-cells', 'fsm-encoding', 'speaker-verification']
  : [];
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
  const snapshot = await page.locator('.resume-artifact').evaluate((article, plainTitles) => {
    const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href');
    if (!canonical) throw new Error('The public résumé must have a canonical URL.');
    // Remove optional web notes before capture; the PDF remains a standalone résumé.
    article.querySelectorAll('[data-resume-web]').forEach((node) => node.remove());
    for (const slug of plainTitles) {
      const anchor = article.querySelector(`#resume-project-${slug} [data-resume-title]`);
      if (!anchor || anchor.getAttribute('data-resume-print-href') !== `/work/${slug}/`) {
        throw new Error(`Missing expected coursework title: ${slug}`);
      }
      anchor.replaceWith(document.createTextNode(anchor.textContent ?? ''));
    }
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
  }, standalonePlainTitles);
  const fingerprint = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  const bytes = await page.pdf({ format: 'A4', printBackground: true, tagged: true });
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  if (pdf.getPageCount() !== 1) throw new Error('The recruiter résumé must print to one A4 page.');
  pdf.setTitle('Leelansh Kharbanda | Engineering Résumé');
  pdf.setAuthor('Leelansh Kharbanda');
  pdf.setKeywords([`${standalone ? 'resume-standalone' : 'resume'}-source-sha256:${fingerprint}`]);
  const file = standalone
    ? pathToFileURL(output)
    : new URL('../public/Leelansh-Kharbanda-Resume.pdf', import.meta.url);
  // A standalone handout must never overwrite the website artifact or an
  // existing owner document, even if the caller supplies its filename.
  await writeFile(file, await pdf.save(), standalone ? { flag: 'wx' } : undefined);
  process.stdout.write(`Wrote one-page résumé PDF: ${file.pathname}\n`);
} finally {
  await browser.close();
}
