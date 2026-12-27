import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

const expected = [
  ['hpc-boost', 'CPU malware detection', 'Team research'],
  ['moe-memory-wall', 'GPU expert prefetch', 'Group coursework'],
  ['kladde', 'Offline encrypted journal', 'Solo'],
  ['life-os', 'Local information retrieval', 'Team project'],
  ['chronos-dsp', 'Wireless channel simulator', 'Solo'],
  ['modulation-studio', 'Browser modulation lab', 'Team project'],
  ['cmos-standard-cells', 'Cell design and layout', 'Individual coursework'],
  ['fsm-encoding', 'RTL state encoding', 'Individual coursework'],
  ['speaker-verification', 'Speaker checks in noise', 'Individual coursework'],
  ['riscv-simulator', 'CPU instruction simulator', 'Team project'],
  ['university-erp', 'Campus admin system', 'Team project'],
  ['tasveer', 'Media society archive', 'Team project'],
] as const;

test('index exposes each purpose and credit through one native project link', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
  for (const [index, [slug, purpose, credit]] of expected.entries()) {
    const row = page.locator('#entry-' + slug + ' .work-item__row');
    await expect(row).toHaveAttribute('href', '/work/' + slug + '/?view=index');
    await expect(row).toHaveAccessibleName(
      new RegExp('P-' + String(index + 1).padStart(2, '0') + '.*' + purpose + '.*' + credit),
    );
    await expect(row.getByText('→')).toHaveAttribute('aria-hidden', 'true');
    await expect(row.locator('.work-index__technologies')).toBeVisible();
  }
  const first = page.locator('#entry-hpc-boost .work-item__row');
  await first.focus();
  await expect(first).toBeFocused();
  await first.press('Enter');
  await expect(page).toHaveURL(/\/work\/hpc-boost\/\?view=index$/);
  await expect(page.locator('.case-hero__credit')).toHaveText('Team research');
  await page.getByRole('link', { name: 'Back to work' }).click();
  await expect(first).toBeFocused();
});

test('phone index retains compact purpose, ownership and metric while Cards retain stack', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/work/');
  await page.evaluate(() => document.fonts.ready);
  const first = page.locator('#entry-hpc-boost .work-item__row');
  await expect(first).toBeInViewport({ ratio: 1 });
  const box = await first.boundingBox();
  expect(box!.height).toBeLessThanOrEqual(130);
  await expect(first.locator('.work-index__technologies')).toBeHidden();
  await expect(first.locator('.work-index__descriptor')).toHaveText('CPU malware detection');
  await expect(first.locator('.work-index__metric')).toContainText('0.889 F1');
  await page.getByRole('button', { name: 'SYSTEMS 4', exact: true }).click();
  const journal = page.getByRole('link', { name: /P-03.*Kladde.*Offline encrypted journal.*Solo/ });
  await expect(journal).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'CARDS', exact: true }).click();
  await expect(page.locator('#project-kladde .project-card__spec-strip')).toContainText('Kotlin');
  await page.getByRole('button', { name: 'INDEX', exact: true }).click();
  await journal.click();
  await expect(page).toHaveURL(/\/work\/kladde\/\?category=systems&view=index$/);
  await expect(page.locator('.case-hero__credit')).toHaveText('Solo');
});

test('static index provides task labels and true credit, with no duplicated CTA', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 664 },
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL! + '/work/');
    const row = page.getByRole('link', {
      name: /P-07.*65 nm CMOS Standard Cells.*Cell design and layout.*Individual coursework/,
    });
    await expect(row).toHaveAttribute('href', '/work/cmos-standard-cells/');
    await expect(row).not.toHaveAccessibleName(/Case Study/);
    await row.click();
    await expect(page).toHaveURL(/\/work\/cmos-standard-cells\/$/);
    await expect(page.locator('.case-hero__credit')).toHaveText(
      'Individual coursework · Digital VLSI Design',
    );
    await expect(page.locator('.spec-strip')).toContainText('Layout checks');
  } finally {
    await context.close();
  }
});

for (const width of [1024, 1280]) {
  test(`desktop index stays within ${width}px without losing labels`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    await page.goto('/work/');
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
    expect(
      await page.locator('.work-item__row:visible').evaluateAll((rows) =>
        rows.every((row) => {
          const box = row.getBoundingClientRect();
          return [...row.children].every((cell) => {
            const bounds = cell.getBoundingClientRect();
            return (
              // Native Firefox reports fractional-grid edges a fraction of
              // a CSS pixel apart (observed <0.0001px); allow one native
              // layout tick, not actual content overflow.
              bounds.left >= box.left - 0.02 &&
              bounds.right <= box.right + 0.02 &&
              cell.scrollWidth <= cell.clientWidth + 1
            );
          });
        }),
      ),
    ).toBe(true);
  });
}
