import { expect, test, type Page } from '@playwright/test';

async function directIndexFits(page: Page, singleRow = true) {
  const header = page.locator('.atlas-header');
  const nav = header.getByRole('navigation', { name: 'Primary navigation', exact: true });
  await expect(nav).toBeVisible();
  await expect(header.locator('.mobile-nav')).toBeHidden();
  await expect(nav.getByRole('link', { name: 'About', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Say hi', exact: true })).toBeVisible();
  const geometry = await header.evaluate((element) => {
    const controls = [
      ...element.querySelectorAll('.identity-link, .atlas-desktop-nav a, .atlas-command'),
    ]
      .map((control) => control.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0);
    const overlaps = controls.some((a, i) =>
      controls
        .slice(i + 1)
        .some(
          (b) =>
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
        ),
    );
    return {
      height: element.getBoundingClientRect().height,
      allFit: controls.every((box) => box.left >= -1 && box.right <= innerWidth + 1),
      overlaps,
    };
  });
  expect(geometry.allFit).toBe(true);
  expect(geometry.overlaps).toBe(false);
  if (singleRow) expect(geometry.height).toBeLessThanOrEqual(72.5);
  return geometry;
}

test('the tablet masthead exposes the full direct index without overlap or an extra row', async ({
  page,
}) => {
  await page.goto('/work/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [761, 768, 820, 853, 900, 960, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await directIndexFits(page);
    await expect(page.locator('.atlas-command')).toHaveAccessibleName('Find projects and commands');
    await expect(page.locator('.atlas-desktop-nav [aria-current="page"]')).toHaveAttribute(
      'href',
      '/work/',
    );
  }
  await page.setViewportSize({ width: 768, height: 900 });
  await page.locator('.atlas-command').click();
  await expect(page.locator('#cmd-console-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.atlas-command')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#cmd-console-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.atlas-command')).toBeFocused();

  // A global shortcut should restore its prior keyboard origin, not force
  // the pointer button to receive focus when it wasn't the opener.
  const about = page.locator('.atlas-desktop-nav a[href="/about/"]');
  await about.focus();
  await page.keyboard.press('Control+k');
  await expect(page.locator('#cmd-console-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(about).toBeFocused();

  // Exceptional text-only enlargement may take another row, but does not
  // clip navigation; the measured sticky offset follows the actual masthead.
  await page.evaluate(() => (document.documentElement.style.fontSize = '150%'));
  const geometry = await directIndexFits(page, false);
  await expect
    .poll(() =>
      page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')),
      ),
    )
    .toBeGreaterThanOrEqual(geometry.height - 1);
  await page.evaluate(() => (document.documentElement.style.fontSize = ''));
});

test('the compact menu closes on widening and only opens again through its own native control', async ({
  page,
}) => {
  await page.setViewportSize({ width: 760, height: 900 });
  await page.goto('/');
  const menu = page.locator('.mobile-nav');
  const summary = menu.locator('summary');
  await expect(summary).toBeVisible();
  await expect(page.locator('.atlas-desktop-nav')).toBeHidden();
  await summary.click();
  await expect(menu).toHaveAttribute('open', '');
  await menu.getByRole('link', { name: 'About', exact: true }).focus();
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(menu).toBeHidden();
  await expect(menu).not.toHaveAttribute('open', '');
  expect(await menu.evaluate((element) => element.contains(document.activeElement))).toBe(false);
  await directIndexFits(page);
  await page.setViewportSize({ width: 760, height: 900 });
  await expect(summary).toBeVisible();
  await expect(menu).not.toHaveAttribute('open', '');
  await summary.click();
  await menu.getByRole('link', { name: 'About', exact: true }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(menu).not.toHaveAttribute('open', '');
});

test('layout-equivalent 125% and 150% zoom retain direct tablet navigation', async ({
  browser,
  baseURL,
}) => {
  for (const [width, ratio] of [
    [1024, 1.25],
    [853, 1.5],
  ] as const) {
    const context = await browser.newContext({
      viewport: { width, height: Math.round(900 / ratio) },
      deviceScaleFactor: ratio,
    });
    try {
      const page = await context.newPage();
      await page.goto(baseURL! + '/resume/');
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => devicePixelRatio)).toBeCloseTo(ratio, 1);
      await directIndexFits(page);
      await expect(page.locator('.atlas-command')).toBeVisible();
    } finally {
      await context.close();
    }
  }
});

test('no-script tablet has direct native navigation, while compact devices keep the native menu', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 768, height: 900 },
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL! + '/');
    await directIndexFits(page);
    await expect(page.locator('.atlas-command')).toBeHidden();
    await page.locator('.atlas-desktop-nav a[href="/about/"]').click();
    await expect(page).toHaveURL(/\/about\/$/);
    await page.setViewportSize({ width: 760, height: 900 });
    await page.locator('.mobile-nav summary').click();
    await expect(page.locator('.mobile-nav').getByRole('link', { name: 'About' })).toBeVisible();
  } finally {
    await context.close();
  }
});
