import { expect, test } from '@playwright/test';

test('the Home channel plate keeps actual coordinates, controls, and text within its frame', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const plate = page.locator('[data-signal-toy]');
  await expect(plate.getByRole('button', { name: 'Destructive Null' })).toBeVisible();

  for (const width of [320, 390, 760, 761, 768, 1100, 1101, 1440, 1600, 2048]) {
    await page.setViewportSize({ width, height: 900 });
    const geometry = await plate.evaluate((el) => {
      const svg = el.querySelector('.signal-toy__svg')!.getBoundingClientRect();
      const canvas = el.querySelector('[data-toy-fdtd]')!.getBoundingClientRect();
      const controls = el.querySelector('.signal-toy__controls')!.getBoundingClientRect();
      const frame = el.getBoundingClientRect();
      const buttons = Array.from(el.querySelectorAll('button, input[type="range"]'), (item) => {
        const rect = item.getBoundingClientRect();
        return {
          width: rect.width,
          height: rect.height,
          contained: rect.left >= frame.left - 1 && rect.right <= frame.right + 1,
          textFits: item.scrollWidth <= item.clientWidth + 1,
        };
      });
      return {
        // The canvas and vector paths use the same 480×270 physical drawing.
        aligned: ['left', 'top', 'width', 'height'].every(
          (key) =>
            Math.abs(
              (svg[key as keyof DOMRect] as number) - (canvas[key as keyof DOMRect] as number),
            ) < 1.5,
        ),
        sideBySide: controls.left >= svg.right - 1,
        stacked: controls.top >= svg.bottom - 1,
        allControlsFit: buttons.every(
          (rect) => rect.height >= 43.9 && rect.width >= 43.9 && rect.contained && rect.textFits,
        ),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    expect(geometry, `plate at ${width}px`).toMatchObject({
      aligned: true,
      allControlsFit: true,
      overflow: 0,
      ...(width >= 761 ? { sideBySide: true } : { stacked: true }),
    });
  }
});

test('the Home sketch link reaches the real instrument in regular motion and retains live behavior', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByRole('link', { name: 'channel sketch', exact: true }).click();
  await expect(page).toHaveURL(/#channel-sketch$/);
  await expect
    .poll(() =>
      page.locator('#channel-sketch').evaluate((el) => {
        const bar = document.querySelector('.site-header')!.getBoundingClientRect();
        return el.getBoundingClientRect().top >= bar.bottom - 2;
      }),
    )
    .toBe(true);
  const toy = page.locator('[data-signal-toy]');
  await toy.getByRole('button', { name: 'Destructive Null' }).click();
  await expect(toy.locator('[data-toy-gain]')).toContainText('-15.4');
  const transmitter = toy.getByRole('slider', { name: 'Transmitter X' });
  await transmitter.focus();
  await transmitter.press('ArrowRight');
  await expect(toy.locator('[data-signal-handle="transmitter"]')).toHaveAttribute(
    'data-x',
    await transmitter.inputValue(),
  );
  await toy.getByRole('button', { name: 'Send pulse' }).click();
  await expect(toy.locator('[data-toy-pulse-status]')).toContainText(/pulse|receiver|arrived/i);
});

test('the new Home layout still reads as a truthful static sketch without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + '/#channel-sketch');
    const toy = page.locator('[data-signal-toy]');
    await expect(toy.locator('.signal-toy__svg')).toBeVisible();
    await expect(toy.locator('.signal-toy__controls')).toBeHidden();
    await expect(toy.locator('.signal-toy__action-bar')).toBeHidden();
    await expect(toy.locator('[data-toy-static-note]')).toBeVisible();
    await expect(page.locator('.sketch-band__copy')).toContainText('not simulator data');
    expect(await toy.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  } finally {
    await context.close();
  }
});
