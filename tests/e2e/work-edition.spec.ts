import { expect, test } from '@playwright/test';

test('real exhibit is discoverable on a phone without burying its title or credit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/work/?view=cards');
  await page.evaluate(() => document.fonts.ready);
  const card = page.locator('#project-hpc-boost');
  await expect(card.locator('h3')).toHaveText('HPC-Boost v2');
  await expect(card.locator('.project-card__meta')).toContainText(/Team research/i);
  const geometry = await card.evaluate((element) => {
    const box = (selector: string) => element.querySelector(selector)!.getBoundingClientRect();
    const title = box('h3');
    const stage = box('.project-card__stage');
    const body = box('.project-card__content');
    return {
      titleBottom: title.bottom,
      stageTop: stage.top,
      stageBottom: stage.bottom,
      bodyTop: body.top,
    };
  });
  expect(geometry.stageTop).toBeLessThan(664);
  expect(geometry.titleBottom).toBeLessThanOrEqual(geometry.stageTop);
  expect(geometry.stageBottom).toBeLessThanOrEqual(geometry.bodyTop);
  await expect(card.getByRole('link', { name: 'Read more' })).toBeVisible();
  await expect(card.locator('.project-card__spec-strip')).toContainText('0.889 F1');
});

test('desktop exhibits and coursework share an aligned, content-led folio', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=cards');
  await page.locator('[data-work-filter=vlsi]').click();
  const widths = await page.locator('[data-featured-list]').evaluate((list) => {
    const width = list.getBoundingClientRect().width;
    const row = (id: string) => list.querySelector('#entry-' + id)!.getBoundingClientRect().width;
    return {
      width,
      hpc: row('hpc-boost'),
      moe: row('moe-memory-wall'),
      cmos: row('cmos-standard-cells'),
    };
  });
  expect(widths.hpc).toBeCloseTo(widths.moe, 0);
  expect(widths.hpc).toBeGreaterThan(widths.width * 0.45);
  expect(widths.hpc).toBeLessThan(widths.width * 0.5);
  expect(widths.cmos).toBeCloseTo(widths.hpc, 0);
  await expect(
    page.locator('#project-cmos-standard-cells .project-card__stage .illustrated-exhibit > img'),
  ).toHaveAttribute('src', '/exhibits/cmos-standard-cells.svg');
  await expect(
    page.locator('#project-cmos-standard-cells .project-card__stage .illustrated-exhibit > img'),
  ).toBeVisible();
  await expect(
    page.locator('#project-cmos-standard-cells .project-card__spec-strip'),
  ).toContainText('45.2 ps');
  await expect(page.locator('#entry-moe-memory-wall [data-work-discovery]')).toBeVisible();
});

test('Work closes with a native source link, including keyboard and no-script use', async ({
  browser,
  baseURL,
}) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({
      javaScriptEnabled,
      viewport: { width: 390, height: 664 },
      reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      await page.goto(baseURL! + '/work/');
      const source = page.getByRole('link', {
        name: 'Open GitHub (opens in a new tab)',
        exact: true,
      });
      await expect(source).toHaveAttribute('href', 'https://github.com/leelanshkharbanda');
      await expect(source).toHaveAttribute('target', '_blank');
      await expect(source).not.toHaveAttribute('data-magnetic');
      await source.focus();
      await expect(source).toBeFocused();
      const geometry = await source.evaluate((link) => ({
        height: link.getBoundingClientRect().height,
        width: link.getBoundingClientRect().width,
        transform: getComputedStyle(link).transform,
        outline: getComputedStyle(link).outlineStyle,
        leftDifference: Math.abs(
          link.getBoundingClientRect().left -
            document.querySelector('#work-contact-title')!.getBoundingClientRect().left,
        ),
      }));
      expect(geometry.height).toBeGreaterThanOrEqual(44);
      expect(geometry.width).toBeGreaterThanOrEqual(44);
      expect(geometry.transform).toBe('none');
      expect(geometry.outline).not.toBe('none');
      expect(geometry.leftDifference).toBeLessThan(0.5);
    } finally {
      await context.close();
    }
  }
});
