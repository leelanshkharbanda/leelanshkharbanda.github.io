import AxeBuilder from '@axe-core/playwright';
import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { getProjectDatum } from '../../src/data/curation';
import { resumeProjectDetails } from '../../src/data/resume-evidence';

test('the recruiter résumé is useful without JavaScript and has a current one-page PDF', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/resume/', baseURL).href);
    const article = page.locator('.resume-artifact');
    await expect(article.getByRole('heading', { level: 1 })).toHaveText('Leelansh Kharbanda');
    await expect(article.locator('.resume-project')).toHaveCount(5);
    for (const text of [
      'Digital VLSI Design',
      'VLSI Design Flow',
      'FPGA / ARM FFT and IFFT',
      'Machine Learning',
      'Accepted at iSES 2026.',
    ]) {
      await expect(article.getByText(text, { exact: true })).toBeVisible();
    }
    await expect(article).not.toContainText(/Qualcomm|CGPA|zero[- ]DSP|Summer IP/i);
    const snapshot = await article.evaluate((element) => {
      const printable = element.cloneNode(true) as HTMLElement;
      printable.querySelectorAll('[data-resume-web]').forEach((node) => node.remove());
      return {
        text: (printable.textContent ?? '').replace(/\s+/gu, ' ').trim(),
        links: Array.from(
          printable.querySelectorAll('a[href]'),
          (anchor) => anchor.getAttribute('data-resume-print-href') ?? anchor.getAttribute('href'),
        ),
      };
    });
    const fingerprint = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
    const download = page.getByRole('link', { name: 'Download PDF' });
    await expect(download).toBeVisible();
    await expect(download).toHaveAttribute('download', 'Leelansh-Kharbanda-Resume.pdf');
    const pdfURL = new URL((await download.getAttribute('href')) ?? '', page.url());
    const response = await context.request.get(pdfURL.href);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('application/pdf');
    const pdf = await PDFDocument.load(await response.body(), { updateMetadata: false });
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getKeywords()).toBe(`resume-source-sha256:${fingerprint}`);

    const proof = article.locator('[data-resume-proof]').first();
    await expect(proof).toHaveAttribute(
      'href',
      '/work/moe-memory-wall/?from=resume#prefetch-comparison',
    );
    await expect(proof).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(download).toBeHidden();
    await expect(proof).toBeHidden();
    const smallestBodyPointSize = await article
      .locator('.resume-project > p')
      .evaluateAll((paragraphs) =>
        Math.min(
          ...paragraphs.map((paragraph) => parseFloat(getComputedStyle(paragraph).fontSize) * 0.75),
        ),
      );
    expect(smallestBodyPointSize).toBeGreaterThanOrEqual(10.9);
  } finally {
    await context.close();
  }
});

const proofCases = [
  {
    slug: 'moe-memory-wall',
    anchor: 'prefetch-comparison',
    values: ['21.18 ms', '16.65 ms'],
    limit: '5.0%',
  },
  {
    slug: 'cmos-standard-cells',
    anchor: 'course-evidence',
    values: ['43.7 ps', '45.2 ps'],
    limit: '125 °C',
  },
  { slug: 'fsm-encoding', anchor: 'course-evidence', values: ['63', '84'], limit: 'physical area' },
  {
    slug: 'speaker-verification',
    anchor: 'course-evidence',
    values: ['3.06%', '42.63%'],
    limit: 'not accuracy',
  },
] as const;

test('compact proof notes compare real results without leaving the résumé', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/resume/');
  await page.evaluate(() => document.fonts.ready);
  const article = page.locator('.resume-artifact');
  await expect(article.locator('[data-resume-proof]')).toHaveCount(proofCases.length);
  await expect(page.locator('#resume-project-fft-ifft [data-resume-proof]')).toHaveCount(0);

  for (const item of proofCases) {
    const row = page.locator(`#resume-project-${item.slug}`);
    const cue = row.locator('[data-resume-proof]');
    const note = row.locator('[data-resume-proof-panel]');
    const { cue: label, question } = resumeProjectDetails[item.slug].proof;
    const spokenName = `${getProjectDatum(item.slug)} ${label}: ${question}`;
    await expect(cue).toHaveAccessibleName(spokenName);
    await expect(cue).toHaveAttribute('aria-expanded', 'false');
    await cue.scrollIntoViewIfNeeded();
    await cue.focus();
    await page.keyboard.press('Enter');
    await expect(cue).toHaveAccessibleName(spokenName);
    await expect(cue).toHaveAttribute('aria-expanded', 'true');
    await expect(note).toBeVisible();
    for (const value of item.values) await expect(note).toContainText(value);
    await expect(note).toContainText(item.limit);
    await expect(note.locator('[data-resume-full-evidence]')).toHaveAttribute(
      'href',
      `/work/${item.slug}/?from=resume#${item.anchor}`,
    );
    await note.locator('[data-resume-proof-close]').click();
    await expect(note).toBeHidden();
    await expect(cue).toBeFocused();
    await expect(cue).toHaveAttribute('aria-expanded', 'false');
    const visibleBelowHeader = await cue.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
      return box.top >= header && box.bottom <= window.innerHeight;
    });
    expect(visibleBelowHeader).toBe(true);
  }

  const cue = page.locator('#resume-project-moe-memory-wall [data-resume-proof]');
  await cue.focus();
  await page.keyboard.press('Space');
  await expect(cue).toHaveAttribute('aria-expanded', 'true');
  const openAudit = await new AxeBuilder({ page }).include('.resume-artifact').analyze();
  expect(
    openAudit.violations.filter(({ impact }) => impact === 'serious' || impact === 'critical'),
  ).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(cue).toHaveAttribute('aria-expanded', 'false');
});

test('résumé proofs point to the corresponding public case evidence and return to their row', async ({
  page,
}) => {
  await page.goto('/resume/');
  for (const item of proofCases) {
    const row = page.locator(`#resume-project-${item.slug}`);
    await row.locator('[data-resume-proof]').click();
    await row.locator('[data-resume-full-evidence]').click();
    await expect(page).toHaveURL(new RegExp(`/work/${item.slug}/\\?from=resume#${item.anchor}$`));
    const evidence = page.locator(`#${item.anchor}`);
    await expect(evidence).toBeVisible();
    for (const value of item.values) await expect(evidence).toContainText(value);
    const back = page.locator('[data-work-return]');
    await expect(back).toHaveAttribute('href', `/resume/?at=${item.slug}`);
    await back.click();
    await expect(page).toHaveURL(new RegExp(`/resume/[?]at=${item.slug}$`));
    const restored = row.locator('[data-resume-proof]');
    await expect(restored).toBeFocused();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await expect(restored).toBeFocused();
    await expect(row.locator('[data-resume-proof-panel]')).toBeHidden();
    expect(
      await restored.evaluate((element) => {
        const cue = element.getBoundingClientRect();
        const sticky = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
        return cue.top >= sticky && cue.bottom <= innerHeight;
      }),
    ).toBe(true);
  }
});

test('an explicit fresh résumé return aligns a real row beneath the sticky header', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/resume/?at=moe-memory-wall');
  const title = page.locator('#resume-project-moe-memory-wall [data-resume-title]');
  await expect(title).toBeFocused();
  await expect
    .poll(() =>
      title.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const sticky = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
        return box.top >= sticky && box.bottom <= innerHeight;
      }),
    )
    .toBe(true);
});
