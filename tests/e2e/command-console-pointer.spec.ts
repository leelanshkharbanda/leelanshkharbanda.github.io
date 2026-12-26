import { expect, test } from '@playwright/test';

const trigger = '[data-work-toolbar] [data-open-cmd]';
const active = '[data-cmd-row].is-active';
const visibleRows = '[data-cmd-list] li:not([hidden]) [data-cmd-row]';
const input = '#cmd-console-input';

test('opening under a stationary mouse does not replace the first result or keyboard selection', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/?category=vlsi&view=index');
  // Put the real mouse where a later row will appear, then open without moving it.
  await page.mouse.move(195, 320);
  await page.keyboard.press('Control+k');
  await expect(page.locator(input)).toBeFocused();
  // Allow native pointer-boundary events caused by the newly positioned dialog to settle.
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  const firstId = await page.locator(visibleRows).first().getAttribute('data-cmd-id');
  const underPointer = await page.evaluate(
    () =>
      document.elementFromPoint(195, 320)?.closest<HTMLElement>('[data-cmd-row]')?.dataset.cmdId,
  );
  expect(underPointer).toBeTruthy();
  expect(underPointer).not.toBe(firstId);
  await expect(page.locator(active)).toHaveAttribute('data-cmd-id', firstId!);

  const second = page.locator(visibleRows).nth(1);
  const secondId = await second.getAttribute('data-cmd-id');
  const box = await second.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2, { steps: 4 });
  await expect(page.locator(active)).toHaveAttribute('data-cmd-id', secondId!);

  const thirdId = await page.locator(visibleRows).nth(2).getAttribute('data-cmd-id');
  await page.locator(input).press('ArrowDown');
  await expect(page.locator(active)).toHaveAttribute('data-cmd-id', thirdId!);
  await expect(page.locator(input)).toBeFocused();

  await page.locator(input).fill('quantum toaster');
  await expect(page.locator(active)).toHaveCount(0);
  await page.locator(input).press('Enter');
  await expect(page.locator('#cmd-console')).toBeVisible();
  await page.locator(input).fill('FFT');
  await expect(page.locator(active)).toHaveAttribute('data-cmd-id', 'open-resume-fft-ifft');
  await page.locator('[data-cmd-id="open-modulation-studio"]').click();
  await expect(page).toHaveURL(/\/work\/modulation-studio\//);
});

test('touch opens with the first result and directly taps another result', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await page.goto('/work/');
    await page.locator(trigger).tap();
    await expect(page.locator(input)).toBeFocused();
    const firstId = await page.locator(visibleRows).first().getAttribute('data-cmd-id');
    await expect(page.locator(active)).toHaveAttribute('data-cmd-id', firstId!);
    await page.locator(input).fill('FFT');
    await expect(page.locator(active)).toHaveAttribute('data-cmd-id', 'open-resume-fft-ifft');
    await page.locator('[data-cmd-id="open-modulation-studio"]').tap();
    await expect(page).toHaveURL(/\/work\/modulation-studio\//);
  } finally {
    await context.close();
  }
});
