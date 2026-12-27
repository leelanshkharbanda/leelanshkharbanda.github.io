import { expect, test, type Page } from '@playwright/test';

async function visibleBelowHeader(page: Page, selector: string) {
  await expect(page.locator(selector)).toBeVisible();
  await expect
    .poll(() =>
      page.locator(selector).evaluate((element) => {
        const box = element.getBoundingClientRect();
        const header = document.querySelector('.site-header')?.getBoundingClientRect();
        // A no-JS open mobile menu scrolls away with its normally positioned header.
        const visibleHeader = header && header.bottom > 0 ? header.bottom : 0;
        return box.top >= visibleHeader - 1 && box.bottom <= window.innerHeight + 1;
      }),
    )
    .toBe(true);
}

async function chipIsCentered(page: Page) {
  const stage = page.locator('[data-chip-stage]');
  const plinth = stage.locator('.chip-plinth');
  await expect(plinth).toHaveCSS('transition-duration', '0s');
  const offset = await stage.evaluate((element) => {
    const base = element.getBoundingClientRect();
    const plate = element.querySelector('.chip-plinth')!.getBoundingClientRect();
    return {
      x: Math.abs(plate.x + plate.width / 2 - (base.x + base.width / 2)) / base.width,
      y: Math.abs(plate.y + plate.height / 2 - (base.y + base.height * 0.47)) / base.height,
    };
  });
  expect(offset.x).toBeLessThan(0.12);
  expect(offset.y).toBeLessThan(0.15);
}

async function portraitIsInItsFrame(page: Page) {
  const frame = page.locator('.chip-snapshot__window');
  const pose = frame.locator('.snap-pose');
  await expect(pose).toHaveCSS('transition-duration', '0s');
  const coverage = await frame.evaluate((element) => {
    const window = element.getBoundingClientRect();
    const art = element.querySelector('.snap-pose')!.getBoundingClientRect();
    const overlapWidth = Math.min(window.right, art.right) - Math.max(window.left, art.left);
    const overlapHeight = Math.min(window.bottom, art.bottom) - Math.max(window.top, art.top);
    return { x: overlapWidth / window.width, y: overlapHeight / window.height };
  });
  expect(coverage.x).toBeGreaterThan(0.65);
  expect(coverage.y).toBeGreaterThan(0.48);
}

test('contact in an engineering case preserves its own route, closes Menu, and returns to proof', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/moe-memory-wall/?view=index#prefetch-comparison');
  await visibleBelowHeader(page, '#prefetch-comparison-title');
  await page.locator('.mobile-nav summary').click();
  const sayHi = page.locator('.mobile-nav').getByRole('link', { name: 'Say hi' });
  await expect(sayHi).toHaveAttribute('href', '#contact');
  await sayHi.click();
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?view=index#contact$/);
  await expect(page.locator('.mobile-nav')).toHaveJSProperty('open', false);
  await visibleBelowHeader(page, '.closing-contact__email');
  await expect(page.getByRole('button', { name: 'Copy email' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Back to top/ })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?view=index#prefetch-comparison$/);
  await visibleBelowHeader(page, '#prefetch-comparison-title');
});

test('desktop About contact stays local and the return-to-top action has a plain accessible name', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about/');
  await page.locator('.atlas-nav-list').getByRole('link', { name: 'Say hi' }).click();
  await expect(page).toHaveURL(/\/about\/#contact$/);
  await visibleBelowHeader(page, '.closing-contact__email');
  const top = page.getByRole('link', { name: 'Back to top', exact: true });
  await expect(top).toHaveAccessibleName('Back to top');
  await top.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
  await expect(page.locator('#main-content')).toBeFocused();
});

test('About topics lead to the promised evidence without discarding canonical identifiers or credit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const topics = [
    ['hpc-boost', 'P-01', 'Team research', 'ledger-title', '#ledger-title'],
    [
      'moe-memory-wall',
      'P-02',
      'Group coursework',
      'prefetch-comparison',
      '#prefetch-comparison-title',
    ],
    ['chronos-dsp', 'P-05', 'Solo', 'trace-title', '#trace-title'],
  ] as const;
  for (const [slug, datum, credit, anchor, heading] of topics) {
    await page.goto('/about/');
    const readingList = page.getByRole('complementary', { name: 'A few things I’ve worked on' });
    await expect(readingList.getByRole('link')).toHaveCount(topics.length);
    const link = readingList.getByRole('link', { name: new RegExp(datum + '.*' + credit) });
    await expect(link).toHaveCount(1);
    const destination = '/work/' + slug + '/?from=about&at=' + slug + '#' + anchor;
    await expect(link).toHaveAttribute('href', destination);
    await expect(link).toContainText(datum);
    await expect(link).toContainText(credit);
    await link.click();
    await expect(page).toHaveURL((url) => url.pathname + url.search + url.hash === destination);
    await visibleBelowHeader(page, heading);
    const back = page.locator('[data-work-return]');
    await expect(back).toHaveAttribute('href', '/about/#reading-' + slug);
    await back.click();
    await expect(page).toHaveURL(new RegExp('/about/#reading-' + slug + '$'));
    await expect(link).toBeFocused();
    await visibleBelowHeader(page, '#reading-' + slug);
  }
});

test('OS reduced motion centers both the Home chip base and the About photo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await chipIsCentered(page);
  await page.locator('[data-chip-trigger]').click();
  await chipIsCentered(page);
  await page.goto('/about/');
  await portraitIsInItsFrame(page);
  await page.locator('[data-snap-shutter]').click();
  await expect(page.locator('[data-chip-snapshot]')).toHaveAttribute('data-mood', 'happy');
  await portraitIsInItsFrame(page);
});

test('manual reduced motion preserves identity positioning across Home and About', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await chipIsCentered(page);
  await page.goto('/about/');
  await portraitIsInItsFrame(page);
  await page.locator('[data-snap-shutter]').focus();
  await page.keyboard.press('Enter');
  await portraitIsInItsFrame(page);
});

test('native no-JS contact stays local and shows only working controls; the portrait still fits', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 664 },
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/about/', baseURL).href);
    await portraitIsInItsFrame(page);
    await expect(page.locator('[data-snap-shutter]')).toBeHidden();
    await page.locator('.mobile-nav summary').click();
    await page.locator('.mobile-nav').getByRole('link', { name: 'Say hi' }).click();
    await expect(page).toHaveURL(/\/about\/#contact$/);
    await visibleBelowHeader(page, '.closing-contact__email');
    await expect(page.locator('.closing-contact__email')).toHaveAttribute('href', /^mailto:/);
    await expect(page.locator('[data-copy-email]')).toBeHidden();
    await expect(page.locator('[data-motion-toggle]')).toBeHidden();
    const top = page.getByRole('link', { name: /Back to top/ });
    await expect(top).toHaveAttribute('href', '#main-content');
    await top.click();
    await expect(page).toHaveURL(/\/about\/#main-content$/);
  } finally {
    await context.close();
  }
});

test('footer controls remain legible and keyboard-reachable at 320px and 200% text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 664 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about/#contact');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });

  const controls = page.locator('.closing-rail__controls');
  const toggle = controls.locator('[data-motion-toggle]');
  const top = controls.getByRole('link', { name: 'Back to top', exact: true });
  await expect(toggle).toBeVisible();
  await expect(top).toBeVisible();
  await controls.scrollIntoViewIfNeeded();
  const layout = await controls.evaluate((element) => {
    const link = element.querySelector('.return-top')!;
    const button = element.querySelector('[data-motion-toggle]')!;
    const linkBox = link.getBoundingClientRect();
    const buttonBox = button.getBoundingClientRect();
    const fontSize = parseFloat(getComputedStyle(link).fontSize);
    const range = document.createRange();
    range.selectNodeContents(link.querySelector('span')!);
    const lineTops = new Set(Array.from(range.getClientRects(), (rect) => Math.round(rect.top)));
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      bothInside: [linkBox, buttonBox].every(
        (box) => box.left >= -1 && box.right <= innerWidth + 1,
      ),
      separate:
        linkBox.bottom <= buttonBox.top + 1 ||
        buttonBox.bottom <= linkBox.top + 1 ||
        linkBox.right <= buttonBox.left + 1 ||
        buttonBox.right <= linkBox.left + 1,
      linkWidthEm: linkBox.width / fontSize,
      linkLines: lineTops.size,
    };
  });
  expect(layout.overflow).toBeLessThanOrEqual(1);
  expect(layout.bothInside).toBe(true);
  expect(layout.separate).toBe(true);
  expect(layout.linkWidthEm).toBeGreaterThanOrEqual(7);
  expect(layout.linkLines).toBeLessThanOrEqual(3);
  await toggle.focus();
  await expect(toggle).toBeFocused();
  await top.focus();
  await expect(top).toBeFocused();
  await top.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
  await expect(page.locator('#main-content')).toBeFocused();
});

test('keyboard Back to top does not wait for smooth scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about/');
  const top = page.getByRole('link', { name: 'Back to top', exact: true });
  await top.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  expect((await top.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await page.locator('[data-motion-toggle]').boundingBox())!.height).toBeGreaterThanOrEqual(
    44,
  );
  await top.focus();
  await top.press('Enter');
  expect(
    await page.evaluate(
      () =>
        new Promise<number>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.scrollY))),
        ),
    ),
  ).toBe(0);
  await expect(page.locator('#main-content')).toBeFocused();
});
