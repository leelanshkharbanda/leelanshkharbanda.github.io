import { expect, test } from '@playwright/test';

test('a copied branch-result link recreates the same recorded path and retains Work return origin', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/work/riscv-simulator/?category=vlsi&view=index');
  await page.locator('.case-primary-action a').click();
  await page.locator('input[name="rv-input"][value="1"]').check();
  await expect(page).toHaveURL(/\?category=vlsi&view=index&branch=1#riscv-branch-trace$/);
  const context = await browser.newContext({ viewport: { width: 390, height: 664 } });
  try {
    const reader = await context.newPage();
    await reader.goto(page.url());
    await expect(reader.locator('input[name="rv-input"][value="1"]')).toBeChecked();
    await expect(reader.locator('[data-rv-result="1"]')).toContainText('Final x6 = 7 · x7 = 8');
    await expect(reader.locator('#riscv-branch-trace')).toBeInViewport();
    await expect(reader.locator('[data-work-return]')).toHaveAttribute(
      'href',
      '/work/?category=vlsi&view=index&at=riscv-simulator',
    );
  } finally {
    await context.close();
  }
});

test('a copied prefetch-policy link reopens the chosen recorded simulation comparison without losing résumé origin', async ({
  page,
  browser,
}) => {
  await page.goto('/work/moe-memory-wall/?from=resume&at=moe-memory-wall');
  await page.locator('.case-primary-action a').click();
  await page.locator('input[name="prefetch-policy"][value="lru"]').check();
  await expect(page).toHaveURL(/\?from=resume&at=moe-memory-wall&policy=lru#prefetch-comparison$/);
  const context = await browser.newContext();
  try {
    const reader = await context.newPage();
    await reader.goto(page.url());
    await expect(reader.locator('input[name="prefetch-policy"][value="lru"]')).toBeChecked();
    await expect(reader.locator('[data-prefetch-detail="lru"]')).toBeVisible();
    await expect(reader.getByRole('link', { name: 'Back to résumé' })).toHaveAttribute(
      'href',
      '/resume/?at=moe-memory-wall',
    );
    await reader.locator('input[name="prefetch-policy"][value="spec-hybrid"]').check();
    await expect(reader).toHaveURL(/\?from=resume&at=moe-memory-wall#prefetch-comparison$/);
  } finally {
    await context.close();
  }
});

test('Chronos copied link retains stage, anomaly, actual proof anchor, and reset semantics', async ({
  page,
  browser,
}) => {
  await page.goto('/work/chronos-dsp/?view=index');
  await page.locator('.trace-inspector__root').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'CFO Drift' }).click();
  await expect(page).toHaveURL(/\?view=index&stage=2&preset=cfo#trace-title$/);
  const context = await browser.newContext({ viewport: { width: 390, height: 664 } });
  try {
    const reader = await context.newPage();
    await reader.goto(page.url());
    await expect(reader.locator('.trace-inspector__root')).toHaveAttribute(
      'data-active-stage',
      'receiver',
    );
    await expect(reader.getByRole('button', { name: 'CFO Drift' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(reader.locator('#trace-title')).toBeInViewport();
    await reader.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(reader).toHaveURL(/\?view=index#trace-title$/);
  } finally {
    await context.close();
  }
});

test('invalid finding query silently selects the native default; no navigation is fabricated', async ({
  page,
}) => {
  await page.goto('/work/riscv-simulator/?branch=https%3A%2F%2Fexample.com#riscv-branch-trace');
  await expect(page.locator('input[name="rv-input"][value="0"]')).toBeChecked();
  await expect(page.getByRole('link', { name: 'Back to work' })).toHaveAttribute('href', '/work/');
});

test.describe('native fallback', () => {
  test.use({ javaScriptEnabled: false });
  test('radio comparisons remain functional without a URL-writing script', async ({ page }) => {
    await page.goto('/work/riscv-simulator/#riscv-branch-trace');
    await page.locator('input[name="rv-input"][value="1"]').check();
    await expect(page.locator('[data-rv-result="1"]')).toBeVisible();
    await expect(page).toHaveURL(/\/work\/riscv-simulator\/#riscv-branch-trace$/);
    await page.goto('/work/moe-memory-wall/#prefetch-comparison');
    await page.locator('input[name="prefetch-policy"][value="lru"]').check();
    await expect(page.locator('[data-prefetch-detail="lru"]')).toBeVisible();
    await expect(page).toHaveURL(/\/work\/moe-memory-wall\/#prefetch-comparison$/);
  });
});
