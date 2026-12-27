import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { projectOrder } from '../../src/data/curation';

test('the case contents preserves the filtered Work journey and keyboard reading point', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/?category=vlsi&view=index');
  const row = page.locator('#entry-moe-memory-wall .work-item__row');
  await row.press('Enter');
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?category=vlsi&view=index$/);

  const outline = page.locator('[data-case-contents]');
  const summary = outline.locator('summary');
  const nav = outline.getByRole('navigation', { name: 'Case sections' });
  await expect(summary).toBeInViewport();
  await expect(nav).toBeHidden();
  await summary.press('Enter');
  await expect(nav).toBeVisible();
  // Safari's default for tabbing to links uses Option-Tab.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(nav.getByRole('link', { name: 'Compare policies' })).toBeFocused();

  await nav.getByRole('link', { name: 'How it works' }).press('Enter');
  await expect(page).toHaveURL(/\?category=vlsi&view=index#how-it-works$/);
  const heading = page.locator('#how-it-works');
  await expect(heading).toBeInViewport();
  await expect(heading).toBeFocused();
  await expect
    .poll(() => heading.evaluate((el) => el.getBoundingClientRect().top))
    .toBeGreaterThanOrEqual(72);

  await page.goBack();
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?category=vlsi&view=index$/);
  await expect(outline).toHaveAttribute('open', '');
  await page.getByRole('link', { name: 'Back to work' }).click();
  await expect(page).toHaveURL(/\/work\/\?category=vlsi&view=index&at=moe-memory-wall$/);
  await expect(row).toBeFocused();
});

test('the phone contents is touchable without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    hasTouch: true,
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 664 },
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + '/work/cmos-standard-cells/');
    const outline = page.locator('[data-case-contents]');
    const summary = outline.locator('summary');
    expect((await summary.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await summary.tap();
    const limits = outline.getByRole('link', { name: 'Limits', exact: true });
    await expect(limits).toBeVisible();
    expect((await limits.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await limits.tap();
    await expect(page).toHaveURL(/#limits$/);
    await expect(page.locator('#limits')).toBeInViewport();
    await page.goBack();
    await expect(outline).toHaveAttribute('open', '');
  } finally {
    await context.close();
  }
});

test('all twelve outlines use existing, unique heading anchors', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const slug of projectOrder) {
    await page.goto(`/work/${slug}/`);
    const outline = page.locator('[data-case-contents]');
    await outline.locator('summary').click();
    const links = await outline.getByRole('link').evaluateAll((anchors) =>
      anchors.map((anchor) => {
        const href = anchor.getAttribute('href');
        return {
          href,
          destinations: href ? document.querySelectorAll(href).length : 0,
        };
      }),
    );
    expect(links.length, slug).toBeGreaterThan(1);
    expect(
      links.map(({ destinations }) => destinations),
      slug,
    ).toEqual(links.map(() => 1));
    expect(new Set(links.map(({ href }) => href)).size, slug).toBe(links.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});

test('the expanded desktop outline has no serious accessibility violations', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/moe-memory-wall/');
  await page.locator('[data-case-contents] summary').press('Enter');
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual(
    [],
  );
});
