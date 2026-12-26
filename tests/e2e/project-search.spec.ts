import { expect, test } from '@playwright/test';

const selectors = {
  trigger: '[data-work-toolbar] [data-open-cmd]',
  input: '#cmd-console-input',
  rows: '[data-cmd-list] li:not([hidden]) [data-cmd-row]',
  active: '[data-cmd-row].is-active',
  empty: '[data-cmd-empty]',
};

test('phone project search finds actual hardware concepts and ranks exact evidence', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/?category=vlsi&view=index');
  await page.locator(selectors.trigger).click();
  const input = page.getByRole('searchbox', { name: 'Search projects and commands' });
  await expect(input).toBeFocused();
  for (const [query, first] of [
    ['vlsi design flow', 'open-fsm-encoding'],
    ['digital vlsi', 'open-cmos-standard-cells'],
    ['gray one-hot', 'open-fsm-encoding'],
    ['speaker noise', 'open-speaker-verification'],
    ['memory prefetch', 'open-moe-memory-wall'],
    ['timing', 'open-cmos-standard-cells'],
    ['PMU', 'open-hpc-boost'],
    ['FFT', 'open-resume-fft-ifft'],
    ['résumé', 'open-resume'],
  ] as const) {
    await input.fill(query);
    await expect(page.locator(selectors.rows).first()).toHaveAttribute('data-cmd-id', first);
    await expect(page.locator(selectors.active)).toHaveAttribute('data-cmd-id', first);
    await expect(page.locator(selectors.empty)).toBeHidden();
  }

  await input.fill('quantum toaster');
  await expect(page.locator(selectors.rows)).toHaveCount(0);
  await expect(page.locator(selectors.active)).toHaveCount(0);
  await expect(page.locator(selectors.empty)).toContainText('No matches');
  await input.press('Enter');
  await expect(page.locator('#cmd-console')).toBeVisible();
  await expect(page).toHaveURL(/\/work\//);

  await input.fill('FFT');
  await expect(page.locator(selectors.rows).nth(1)).toHaveAttribute(
    'data-cmd-id',
    'open-modulation-studio',
  );
  await input.press('ArrowDown');
  await expect(page.locator(selectors.active)).toHaveAttribute(
    'data-cmd-id',
    'open-modulation-studio',
  );
  await input.press('ArrowUp');
  await input.press('Enter');
  await expect(page).toHaveURL(/\/resume\/#resume-project-fft-ifft$/);
  const evidence = page.locator('#resume-project-fft-ifft');
  await expect(evidence).toContainText('FPGA / ARM FFT and IFFT');
  await expect(evidence).toBeVisible();
});

test('explicit filter and keyboard project navigation preserve Work context', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/?category=dsp&view=index');
  await page.locator(selectors.trigger).click();
  const input = page.locator(selectors.input);
  await input.fill('filter vlsi');
  await expect(page.locator(selectors.active)).toHaveAttribute('data-cmd-id', 'filter-vlsi');
  await input.press('Enter');
  await expect(page).toHaveURL(/category=vlsi/);

  await page.locator(selectors.trigger).click();
  await input.fill('memory prefetch');
  await input.press('Enter');
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?category=vlsi&view=index$/);
});

test('no-JavaScript readers get the real Work links, not a nonfunctional search button', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/work/');
    await expect(page.locator(selectors.trigger)).toBeHidden();
    const nativeCase = page.locator('#entry-cmos-standard-cells .work-item__row');
    await expect(nativeCase).toBeVisible();
    await nativeCase.click();
    await expect(page).toHaveURL(/\/work\/cmos-standard-cells\/$/);
  } finally {
    await context.close();
  }
});
