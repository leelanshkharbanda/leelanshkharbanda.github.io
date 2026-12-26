import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

const route = '/work/moe-memory-wall/';

test('compares the three fixed policies and keeps the source link still when stepping', async ({
  page,
}) => {
  await page.goto(route);
  const comparison = page.getByRole('region', { name: 'When does prefetching pay off?' });
  const specHybrid = comparison.getByRole('radio', { name: 'Our spec-hybrid prefetch' });
  const stMoe = comparison.getByRole('radio', { name: 'ST-MoE reimplementation' });
  const onDemand = comparison.getByRole('radio', { name: 'On demand + LRU' });
  const source = comparison.getByRole('link', { name: 'TinyMoE prose results' });
  await expect(specHybrid).toBeChecked();
  await expect(comparison.getByText('16.65 ms', { exact: true })).toBeVisible();
  await expect(comparison.getByText('21.63 ms', { exact: true })).toBeVisible();
  await expect(comparison.getByText('21.18 ms', { exact: true })).toBeVisible();
  await expect(comparison.getByText('Less waiting, more traffic')).toBeVisible();
  await expect(comparison.getByText('not GPU benchmarks', { exact: false })).toBeVisible();
  const results =
    'https://github.com/leelanshkharbanda/MoE-Memory-Wall-CA-Project/blob/9e2e984bc6cba42199b6b28466debc1cbfc755f7/RESULTS.md';
  await expect(source).toHaveAttribute('href', results + '#L138-L145');
  await expect(
    comparison.getByRole('link', { name: 'synthetic Mixtral-calibrated routing' }),
  ).toHaveAttribute('href', results + '#L232-L239');
  await expect(comparison.getByRole('link', { name: 'uniform random routing' })).toHaveAttribute(
    'href',
    results + '#L277-L282',
  );
  await page.evaluate(() => document.fonts.ready);
  const sourcePosition = () =>
    source.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + window.scrollX, y: rect.top + window.scrollY };
    });
  const original = await sourcePosition();
  await specHybrid.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(stMoe).toBeChecked();
  await expect(stMoe).toBeFocused();
  await expect(comparison.getByText('Moving more isn’t enough')).toBeVisible();
  await expect(comparison.getByText('Less waiting, more traffic')).toBeHidden();
  await page.keyboard.press('ArrowLeft');
  await expect(onDemand).toBeChecked();
  await expect(onDemand).toBeFocused();
  await expect(comparison.getByText('Wait for the weight', { exact: true })).toBeVisible();
  await expect(comparison.getByText('Moving more isn’t enough')).toBeHidden();
  const settled = await sourcePosition();
  expect(Math.abs(settled.x - original.x)).toBeLessThan(0.25);
  expect(Math.abs(settled.y - original.y)).toBeLessThan(0.25);
});

test('comparison has no scoped axe violations', async ({ page, browserName }) => {
  test.skip(
    browserName === 'firefox',
    'Local Firefox renderer crashes on axe injection; native input is tested in all three engines.',
  );
  await page.goto(route);
  const comparison = page.getByRole('region', { name: 'When does prefetching pay off?' });
  await comparison.getByRole('radio', { name: 'ST-MoE reimplementation' }).check();
  await expect(comparison.getByText('Moving more isn’t enough')).toBeVisible();
  const audit = await new AxeBuilder({ page }).include('#prefetch-comparison').analyze();
  expect(audit.violations).toEqual([]);
});

test('touch selection and the full comparison work without JavaScript or motion', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    hasTouch: true,
    reducedMotion: 'reduce',
    viewport: { width: 320, height: 720 },
  });
  try {
    const page = await context.newPage();
    await page.goto(route);
    const comparison = page.getByRole('region', { name: 'When does prefetching pay off?' });
    await expect(comparison.getByText('6.32 ms waiting', { exact: true })).toBeVisible();
    await expect(comparison.getByText('11.30 ms waiting', { exact: true })).toBeVisible();
    await expect(comparison.getByText('10.85 ms waiting', { exact: true })).toBeVisible();
    await expect(comparison.getByRole('radio', { name: 'Our spec-hybrid prefetch' })).toBeChecked();
    await comparison.getByText('ST-MoE reimplementation', { exact: true }).tap();
    await expect(comparison.getByRole('radio', { name: 'ST-MoE reimplementation' })).toBeChecked();
    await expect(comparison.getByText('23.3% more data', { exact: false })).toBeVisible();
    const bounds = await comparison.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
  } finally {
    await context.close();
  }
});
