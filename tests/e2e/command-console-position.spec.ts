import { expect, test, type Page } from '@playwright/test';

const dialog = '#cmd-console';
const input = '#cmd-console-input';
const list = '[data-cmd-list]';

async function consoleGeometry(page: Page) {
  return page.locator(dialog).evaluate((el) => {
    const field = el.querySelector<HTMLInputElement>('#cmd-console-input')!;
    const results = el.querySelector<HTMLElement>('[data-cmd-list]')!;
    const box = el.getBoundingClientRect();
    const fieldBox = field.getBoundingClientRect();
    return {
      top: box.top,
      bottom: box.bottom,
      height: box.height,
      fieldTop: fieldBox.top,
      fieldBottom: fieldBox.bottom,
      viewportHeight: innerHeight,
      listHeight: results.clientHeight,
      listScrollHeight: results.scrollHeight,
    };
  });
}

test('mobile search does not move the input when exact results replace the index', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/work/');
    await page.locator('[data-work-toolbar] [data-open-cmd]').click();
    await expect(page.locator(input)).toBeFocused();
    const initial = await consoleGeometry(page);
    for (const query of ['speaker noise', 'quantum toaster', 'FFT', '']) {
      await page.locator(input).fill(query);
      const next = await consoleGeometry(page);
      expect(Math.abs(next.top - initial.top)).toBeLessThanOrEqual(1);
      expect(Math.abs(next.fieldTop - initial.fieldTop)).toBeLessThanOrEqual(1);
      if (query === 'quantum toaster') {
        await expect(page.locator('[data-cmd-empty]')).toBeVisible();
        expect(next.height).toBeLessThan(initial.height);
      }
    }
    await page.keyboard.press('Escape');
    await expect(page.locator(dialog)).toBeHidden();
  }
});

test('phone-height constrained search keeps the input visible and results scrollable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/');
  await page.locator('[data-work-toolbar] [data-open-cmd]').click();
  await expect(page.locator(input)).toBeFocused();
  // Reduced browser viewport is a keyboard-sized proxy, not a physical keyboard test.
  await page.setViewportSize({ width: 390, height: 430 });
  const constrained = await consoleGeometry(page);
  expect(constrained.fieldTop).toBeGreaterThanOrEqual(0);
  expect(constrained.fieldBottom).toBeLessThan(constrained.viewportHeight);
  expect(constrained.bottom).toBeLessThanOrEqual(constrained.viewportHeight);
  expect(constrained.listScrollHeight).toBeGreaterThan(constrained.listHeight);
  await expect(page.locator(input)).toBeFocused();
  await page.locator(input).fill('FFT');
  const filtered = await consoleGeometry(page);
  expect(Math.abs(filtered.top - constrained.top)).toBeLessThanOrEqual(1);
  expect(Math.abs(filtered.fieldTop - constrained.fieldTop)).toBeLessThanOrEqual(1);
  await expect(page.locator(list).locator('[data-cmd-row].is-active')).toHaveAttribute(
    'data-cmd-id',
    'open-resume-fft-ifft',
  );
});

test('desktop retains the existing centered command dialog', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/');
  await page.locator('[data-work-toolbar] [data-open-cmd]').click();
  for (const query of ['', 'speaker noise', 'quantum toaster']) {
    await page.locator(input).fill(query);
    const box = await consoleGeometry(page);
    expect(Math.abs(box.top - (box.viewportHeight - box.height) / 2)).toBeLessThanOrEqual(1);
  }
});
