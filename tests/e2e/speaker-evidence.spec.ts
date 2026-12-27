import { expect, test } from '@playwright/test';

const route = '/work/speaker-verification/';
const measurements = [
  ['30 dB', '10.71%', '+7.65'],
  ['20 dB', '20.09%', '+17.03'],
  ['15 dB', '24.32%', '+21.26'],
  ['10 dB', '30.04%', '+26.98'],
  ['5 dB', '34.95%', '+31.89'],
  ['0 dB', '42.63%', '+39.57'],
] as const;

test('speaker evidence compares every recorded probe with clean at phone width without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(route);
      const figure = page.locator('#course-evidence');
      await expect(figure.locator('.noise__headline')).toHaveText(/^3\.06\s*%$/);
      await expect(figure.locator('.noise__plot')).toBeHidden();
      await expect(figure.locator('.noise__compact')).toBeVisible();
      const rows = figure.locator('.noise__compact-row');
      await expect(rows).toHaveCount(measurements.length);
      for (const [index, [condition, eer, increase]] of measurements.entries()) {
        const row = rows.nth(index);
        await expect(row).toContainText(condition);
        await expect(row.locator('strong')).toHaveText(eer);
        await expect(row.locator('small')).toContainText(increase);
        await expect(row.locator('small')).toContainText('percentage points above clean');
      }
      await expect(figure.locator('input, button, select')).toHaveCount(0);
      expect(
        await figure.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
        `speaker figure at ${width}px`,
      ).toBeTruthy();
    }
  } finally {
    await context.close();
  }
});

test('speaker evidence retains the full curve and separate clean control at desktop width', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(route);
  const figure = page.locator('#course-evidence');
  await expect(figure.locator('.noise__headline')).toHaveText(/^3\.06\s*%$/);
  const plot = figure.locator('.noise__plot');
  await expect(plot).toBeVisible();
  await expect(figure.locator('.noise__compact')).toBeHidden();
  await expect(plot.locator('.noise__point')).toHaveCount(measurements.length);
  for (const [, eer] of measurements) {
    await expect(plot.locator('.noise__value').filter({ hasText: eer })).toHaveCount(1);
  }
});
