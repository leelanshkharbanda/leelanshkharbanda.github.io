import { expect, test, type Page } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

async function contactChoicesFit(page: Page) {
  await expect
    .poll(() =>
      page
        .locator('.closing-matrix a, .closing-rail__controls a, .closing-rail__controls button')
        .evaluateAll((els) => {
          const headerBottom = document
            .querySelector('.site-header')!
            .getBoundingClientRect().bottom;
          return els.every((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.top >= headerBottom - 1 &&
              box.bottom <= innerHeight + 1 &&
              box.left >= -1 &&
              box.right <= innerWidth + 1
            );
          });
        }),
    )
    .toBe(true);
}

test('the closing colophon stays compact at ordinary desktop, tablet and phone widths', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const sizes = [
    { width: 1440, height: 900, budget: 420 },
    { width: 820, height: 900, budget: 420 },
    { width: 390, height: 664, budget: 500 },
    { width: 320, height: 740, budget: 600 },
  ];
  for (const { width, height, budget } of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto('/about/#contact');
    await page.evaluate(() => document.fonts.ready);
    const footer = page.locator('#contact');
    await expect(footer.locator('.closing-signature__plate svg')).toBeVisible();
    const actual = await footer.evaluate((element) => element.getBoundingClientRect().height);
    expect(actual, `Closing colophon at ${width}px`).toBeLessThanOrEqual(budget);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1);
  }
});

test('ordinary phone contact exposes all destinations and controls without a second scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/work/cmos-standard-cells/');
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.mobile-nav summary').click();
  await page.locator('.mobile-nav').getByRole('link', { name: 'Say hi' }).click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator('.mobile-nav')).not.toHaveAttribute('open', '');
  await expect(page.locator('[data-copy-email]')).toBeVisible();
  await contactChoicesFit(page);
  const links = page.locator('.closing-matrix a');
  await expect(links).toHaveCount(4);
  for (const link of await links.all()) {
    const box = await link.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator('.closing-contact__email')).toHaveAttribute('href', /^mailto:/);
  await expect(page.locator('.closing-contact__availability')).not.toContainText('summer');
  const profile = page.locator('.closing-matrix').getByRole('link', { name: /About me/ });
  await expect(profile).toHaveAttribute('href', '/about/');
  await expect(profile).not.toHaveAttribute('target', '_blank');
  await expect(page.locator('.closing-matrix a[href="/resume/"]')).toContainText('Résumé →');
  await profile.click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(page.locator('main h1')).toHaveText('About me.');
});

test('mobile menu dismisses naturally without trapping focus or canceling an outside action, after route swaps too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/work/cmos-standard-cells/');
  const menu = page.locator('.mobile-nav');
  const summary = menu.locator('summary');
  await summary.click();
  await menu.getByRole('link', { name: 'About', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(summary).toBeFocused();

  const evidence = page.locator('.case-primary-action .button--primary');
  await summary.click();
  await evidence.focus();
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(evidence).toBeFocused();

  await summary.click();
  await evidence.click();
  await expect(page).toHaveURL(/#course-evidence$/);
  await expect(menu).not.toHaveAttribute('open', '');
  await summary.click();
  await menu.getByRole('link', { name: 'About', exact: true }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(page.locator('main h1')).toHaveText('About me.');
  await summary.click();
  await menu.getByRole('link', { name: 'About', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(summary).toBeFocused();
});

test('touch outside dismisses the native menu', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Native mobile touch context verified in Chromium.');
  const context = await browser.newContext({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/work/cmos-standard-cells/', baseURL).href);
    await page.locator('.mobile-nav summary').tap();
    await expect(page.locator('.mobile-nav')).toHaveAttribute('open', '');
    await page.touchscreen.tap(24, 340);
    await expect(page.locator('.mobile-nav')).not.toHaveAttribute('open', '');
  } finally {
    await context.close();
  }
});

test('copy retains its action label on hover and focus; actual copy alone shows success', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Clipboard read permission verified in Chromium.');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/about/#contact');
  const copy = page.getByRole('button', { name: 'Copy email' });
  const label = copy.locator('.copy-email__face--default');
  await copy.hover();
  await expect(label).toHaveCSS('opacity', '1');
  await page.locator('.closing-contact__email').focus();
  await page.keyboard.press('Tab');
  await expect(copy).toBeFocused();
  await expect(label).toHaveCSS('opacity', '1');
  await copy.click();
  await expect(copy).toHaveAttribute('data-copy-state', 'copied');
  await expect(copy.locator('.copy-email__face--copied')).toHaveCSS('opacity', '1');
  const address = await page.locator('.closing-contact__email').innerText();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
});

test('narrow or enlarged contact uses one column, and no-JS choices still navigate', async ({
  page,
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 664 },
    reducedMotion: 'reduce',
  });
  try {
    const staticPage = await context.newPage();
    await staticPage.goto(new URL('/about/#contact', baseURL).href);
    const matrix = staticPage.locator('.closing-matrix');
    expect(
      await matrix.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
    ).toBe(1);
    await expect(staticPage.locator('[data-copy-email]')).toBeHidden();
    await expect(staticPage.locator('.closing-contact__email')).toHaveAttribute('href', /^mailto:/);
    await matrix.getByRole('link', { name: /Résumé/ }).click();
    await expect(staticPage).toHaveURL(/\/resume\/$/);
    await expect(staticPage.getByRole('link', { name: 'Download PDF' })).toBeVisible();
  } finally {
    await context.close();
  }

  // Use the normal browser for the explicit type-size simulation; Playwright's
  // style injection itself is unavailable inside the no-JS context.
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/about/#contact');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const matrix = page.locator('.closing-matrix');
  expect(
    await matrix.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length),
  ).toBe(1);
  expect(
    await matrix.locator('a').evaluateAll((els) =>
      els.every((el) => {
        const r = el.getBoundingClientRect();
        return r.left >= -1 && r.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1;
      }),
    ),
  ).toBe(true);
});
