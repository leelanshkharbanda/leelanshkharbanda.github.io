import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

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
    const snapshot = await article.evaluate((element) => ({
      text: (element.textContent ?? '').replace(/\s+/gu, ' ').trim(),
      links: Array.from(element.querySelectorAll('a[href]'), (anchor) =>
        anchor.getAttribute('href'),
      ),
    }));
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

    await page.emulateMedia({ media: 'print' });
    await expect(download).toBeHidden();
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
