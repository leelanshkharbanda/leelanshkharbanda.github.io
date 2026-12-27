import { expect, test } from '@playwright/test';

const ledgerCases = [
  'hpc-boost',
  'moe-memory-wall',
  'chronos-dsp',
  'riscv-simulator',
  'modulation-studio',
  'kladde',
  'life-os',
  'university-erp',
  'tasveer',
] as const;

test('each mobile ledger exposes its method and source without horizontal scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const slug of ledgerCases) {
    await page.goto('/work/' + slug + '/#ledger-title');
    const table = page.getByRole('table', { name: 'Results & links' });
    const rows = table.locator('tbody tr');
    await expect(table.getByRole('columnheader', { name: 'Notes' })).toHaveCount(1);
    await expect(table.getByRole('rowheader')).toHaveCount(await rows.count());

    const geometry = await table.evaluate((element) => {
      const frame = element.parentElement!;
      const bounds = frame.getBoundingClientRect();
      return {
        width: frame.clientWidth,
        scrollWidth: frame.scrollWidth,
        cells: [...element.querySelectorAll('tbody td')].map((cell) => {
          const rect = cell.getBoundingClientRect();
          return rect.left >= bounds.left && rect.right <= bounds.right;
        }),
        sources: [...element.querySelectorAll<HTMLAnchorElement>('tbody a')].map((source) => ({
          height: source.getBoundingClientRect().height,
          href: source.href,
        })),
      };
    });
    expect(geometry.scrollWidth, slug).toBeLessThanOrEqual(geometry.width);
    expect(geometry.cells.every(Boolean), slug).toBe(true);
    expect(
      geometry.sources.every(({ height, href }) => height >= 44 && href.startsWith('https://')),
      slug,
    ).toBe(true);
    const source = table.getByRole('link', { name: 'E-01 · Source' });
    await source.focus();
    await expect(source).toBeFocused();
    await expect(source).toBeInViewport();
  }
});

test('the findings sheet keeps its table relationships and links without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await page.goto('/work/hpc-boost/#ledger-title');
    const table = page.getByRole('table', { name: 'Results & links' });
    await expect(table.getByRole('row')).toHaveCount(3);
    await expect(table.getByRole('columnheader', { name: 'Notes' })).toHaveCount(1);
    await expect(table.getByRole('rowheader')).toHaveCount(2);
    await expect(table.getByRole('cell')).toHaveCount(6);
    await expect(table.getByRole('link', { name: 'E-01 · Source' })).toHaveAttribute(
      'href',
      /\/RESULTS\.md$/,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(table.getByRole('rowheader')).toHaveCount(2);
    const width = await table.evaluate((element) => ({
      client: element.parentElement!.clientWidth,
      scroll: element.parentElement!.scrollWidth,
    }));
    expect(width.scroll).toBeLessThanOrEqual(width.client);
    await table.getByRole('link', { name: 'E-01 · Source' }).focus();
    await expect(table.getByRole('link', { name: 'E-01 · Source' })).toBeInViewport();
  } finally {
    await context.close();
  }
});

test('ledger-first evidence returns directly to the exact Home or Work origin', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const origin = page.locator('#atlas-entry-hpc-boost');
    await page
      .locator('[data-atlas-specimen]')
      .first()
      .getByRole('link', { name: 'Results & sources' })
      .click();
    const back = page.locator('.ledger-return');
    await expect(back).toHaveAttribute('href', '/#atlas-entry-hpc-boost');
    await expect(back).toBeInViewport({ ratio: 1 });
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await back.click();
    await expect(page).toHaveURL(/\/#atlas-entry-hpc-boost$/);
    await expect(origin).toBeFocused();

    await page.goto('/work/?category=vlsi&view=index');
    const row = page.locator('#entry-hpc-boost .work-item__row');
    await row.click();
    await page.locator('.case-primary-action a').first().click();
    await expect(back).toHaveAttribute('href', '/work/?category=vlsi&view=index&at=hpc-boost');
    await expect(back).toBeInViewport({ ratio: 1 });
    await back.click();
    await expect(row).toBeFocused();
    await expect(page.locator('[data-work-filter=vlsi]')).toHaveAttribute('aria-pressed', 'true');
  }
});

test('ledger return works as an unenhanced native link', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await page.goto('/work/hpc-boost/#ledger-title');
    const back = page.locator('.ledger-return');
    await expect(back).toHaveAttribute('href', '/work/');
    await back.click();
    await expect(page).toHaveURL(/\/work\/$/);
  } finally {
    await context.close();
  }
});
