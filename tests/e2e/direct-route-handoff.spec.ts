import { expect, test, type Page } from '@playwright/test';

async function firstVisibleHit(page: Page, selector: string, expected: string) {
  // Only wait for the destination layout to exist. Do not wait for a
  // transition to finish or use locator.click's stability/actionability loop.
  await page.waitForFunction((target) => {
    const box = document.querySelector(target)?.getBoundingClientRect();
    return box && box.width > 0 && box.height > 0 && box.top >= 0 && box.bottom < innerHeight;
  }, selector);
  const box = (await page.locator(selector).boundingBox())!;
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const hit = await page.evaluate(
    ({ x, y, selector }) =>
      document.elementFromPoint(x, y)?.closest(selector)?.getAttribute('href'),
    { ...point, selector },
  );
  expect(hit).toBe(expected);
  return point;
}

for (const mode of ['desktop', 'phone'] as const) {
  test(`the first trusted return already hits the live proof control on ${mode}`, async ({
    browser,
  }) => {
    const phone = mode === 'phone';
    const context = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: phone,
      reducedMotion: 'no-preference',
    });
    try {
      const page = await context.newPage();
      const failures: string[] = [];
      page.on('pageerror', (e) => failures.push(e.message));
      const press = (point: { x: number; y: number }) =>
        phone ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y);
      const activate = async (selector: string) => {
        await page.locator(selector).scrollIntoViewIfNeeded();
        const box = (await page.locator(selector).boundingBox())!;
        await press({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
      };

      await page.goto('/');
      await activate('#opening-note');
      await page.waitForURL(/\/work\/cmos-standard-cells\/.*#course-evidence$/);
      const back = await firstVisibleHit(
        page,
        '#course-evidence [data-proof-return]',
        '/#opening-note',
      );
      await expect(page.locator('#course-evidence [data-folio-arrival]')).toHaveText('P-07');
      await press(back);
      await page.waitForURL(/\/#opening-note$/);
      await expect(page.locator('#opening-note')).toBeFocused();

      await page.goto('/work/?category=vlsi&view=index');
      await activate('[data-work-discovery]');
      await page.waitForURL(/\/work\/moe-memory-wall\/.*#prefetch-comparison$/);
      const workBack = await firstVisibleHit(
        page,
        '#prefetch-comparison [data-proof-return]',
        '/work/?category=vlsi&view=index&at=work-discovery',
      );
      await expect(page.locator('#prefetch-comparison [data-folio-arrival]')).toHaveText('P-02');
      await press(workBack);
      await expect(page).toHaveURL(/at=work-discovery$/);
      await expect(page.locator('[data-work-discovery]')).toBeFocused();
      expect(failures).toEqual([]);
    } finally {
      await context.close();
    }
  });
}

test('an engine without native view transitions swaps directly instead of waiting for an old-page fade', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined });
    Object.assign(window, { sawFallbackFade: false });
    const watch = () => {
      new MutationObserver((changes) => {
        if (changes.some((change) => change.attributeName === 'data-astro-transition-fallback')) {
          Object.assign(window, { sawFallbackFade: true });
        }
      }).observe(document.documentElement, { attributes: true });
    };
    if (document.documentElement) watch();
    else document.addEventListener('DOMContentLoaded', watch, { once: true });
  });
  await page.goto('/');
  await page.locator('#opening-note').click();
  await page.waitForURL(/#course-evidence$/);
  const back = await firstVisibleHit(
    page,
    '#course-evidence [data-proof-return]',
    '/#opening-note',
  );
  await page.mouse.click(back.x, back.y);
  await expect(page).toHaveURL(/\/#opening-note$/);
  await expect(page.locator('#opening-note')).toBeFocused();
  expect(
    await page.evaluate(() => (window as unknown as { sawFallbackFade: boolean }).sawFallbackFade),
  ).toBe(false);
});

test('keyboard and reduced-motion navigation retain immediate focus without the ink cue', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('#opening-note').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#course-evidence$/);
  await expect(page.locator('[data-folio-arrival]')).toHaveCount(0);
  await page.locator('#course-evidence [data-proof-return]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#opening-note')).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#opening-note').click();
  await expect(page).toHaveURL(/#course-evidence$/);
  await expect(page.locator('[data-folio-arrival]')).toHaveCount(0);
});
