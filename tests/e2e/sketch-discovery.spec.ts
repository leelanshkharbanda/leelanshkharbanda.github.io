import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce', viewport: { width: 390, height: 664 } });

test('a reader can skip the optional experiment, or reach a real sketch in one step', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.hero-intro')).toContainText('channel sketch below.');
  await expect(page.locator('.sketch-band__next')).toContainText(
    'compare expert prefetch policies in simulation.',
  );
  await page.evaluate(() => document.fonts.ready);
  const selected = page.locator('.hero-actions').getByRole('link', { name: 'Selected work' });
  await selected.click();
  await expect(page).toHaveURL(/\/#selected-work$/);
  await page.goto('/');
  const discovery = page.getByRole('link', { name: 'channel sketch', exact: true });
  await expect(discovery).toHaveAttribute('href', '#channel-sketch');
  await discovery.focus();
  await discovery.press('Enter');
  await expect(page).toHaveURL(/\/#channel-sketch$/);
  const preset = page.getByRole('button', { name: 'Destructive Null' });
  await expect(preset).toBeInViewport();
  await preset.click();
  await expect(page.locator('[data-toy-gain]')).toContainText('-15.4');

  await page.getByRole('link', { name: 'Follow a recorded RISC-V branch' }).click();
  await expect(page).toHaveURL(
    /\/work\/riscv-simulator\/\?from=home&at=channel-sketch&sketch=null#riscv-branch-trace$/,
  );
  await expect(page.getByRole('heading', { name: 'One bit, two paths' })).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/\/\?sketch=null#channel-sketch$/);
  await expect(page.locator('[data-toy-gain]')).toContainText('-15.4');
  await page.getByRole('link', { name: 'compare expert prefetch policies' }).click();
  await expect(page).toHaveURL(
    /\/work\/moe-memory-wall\/\?from=home&at=channel-sketch&sketch=null#prefetch-comparison$/,
  );
  await expect(
    page.getByRole('heading', { name: 'When does prefetching pay off?' }),
  ).toBeInViewport();
});

test('the sketch and its related evidence stay readable without JS', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 664 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL!);
    await page.getByRole('link', { name: 'channel sketch', exact: true }).click();
    await expect(page).toHaveURL(/\/#channel-sketch$/);
    // Text selectors intentionally skip <noscript>; check its actual rendered fallback.
    const fallback = page.locator('noscript .signal-toy__readout-note');
    await expect(fallback).toBeVisible();
    await expect(fallback).toHaveText('Fixed direct and reflected path lengths.');
    await expect(page.locator('[data-toy-direct]')).toHaveText('267 units');
    await expect(page.locator('[data-toy-echo]')).toHaveText('365 units');
    await expect(page.getByRole('button', { name: 'Destructive Null' })).toBeHidden();
    await page.getByRole('link', { name: 'Follow a recorded RISC-V branch' }).click();
    await expect(page).toHaveURL(
      /\/work\/riscv-simulator\/\?from=home&at=channel-sketch#riscv-branch-trace$/,
    );
    await expect(page.getByRole('heading', { name: 'One bit, two paths' })).toBeVisible();
  } finally {
    await context.close();
  }
});
