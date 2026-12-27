import { expect, test } from '@playwright/test';

test('the MoE field sheet exposes the real comparison before supporting material and schematic', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    '/work/moe-memory-wall/?from=resume&at=moe-memory-wall&policy=lru#prefetch-comparison',
  );
  const comparison = page.locator('#prefetch-comparison');
  await expect(comparison.getByRole('radio', { name: 'On demand + LRU' })).toBeChecked();
  await expect(comparison).toContainText('21.18');
  await expect(comparison).toContainText('16.65');
  await expect(comparison).toContainText('C = 64');
  await expect(
    comparison.getByText('These are simulator outputs, not GPU benchmarks.', { exact: false }),
  ).toBeVisible();
  const rail = page.locator('.case-source-rail');
  await expect(rail.getByRole('link')).toHaveCount(4);
  await expect(rail.getByRole('link', { name: /Generated results/ })).toHaveAttribute(
    'href',
    /9e2e984bc6cba42199b6b28466debc1cbfc755f7\/RESULTS\.md$/,
  );
  expect(
    await comparison.evaluate((element) => {
      const rail = document.querySelector('.case-source-rail');
      const schematic = document.querySelector('.case-body > .project-visual__root');
      return Boolean(
        rail &&
        schematic &&
        (element.compareDocumentPosition(rail) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
        (rail.compareDocumentPosition(schematic) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      );
    }),
  ).toBe(true);
  await expect(page.locator('.case-ledger-jump')).toHaveAttribute('href', '#ledger-title');
  await expect(page.locator('.case-hero__credit')).toHaveText('Group coursework · Simulation');
  await expect(comparison.locator('[data-proof-return]')).toHaveAttribute(
    'href',
    '/resume/?at=moe-memory-wall',
  );
});

test('the lab field sheet is readable and linked without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    await page.goto('/work/cmos-standard-cells/');
    await expect(page.locator('.case-hero__credit')).toHaveText(
      'Individual coursework · Digital VLSI Design',
    );
    await page.getByRole('link', { name: 'See the lab results' }).click();
    await expect(page).toHaveURL(/#course-evidence$/);
    const figure = page.locator('#course-evidence');
    for (const value of [
      '43.7',
      '45.2',
      '150',
      '121.8',
      '1.08 V / 125 °C',
      'not measured silicon',
    ]) {
      await expect(figure).toContainText(value);
    }
    await figure.locator('.proof-page-mark__identity').click();
    await expect(page).toHaveURL(/#case-overview$/);
    await expect(page.getByRole('link', { name: 'Back to résumé' })).toHaveAttribute(
      'href',
      '/resume/#resume-project-cmos-standard-cells',
    );
  } finally {
    await context.close();
  }
});

// The project mark is the same paper navigator beside a lab sheet and a dark instrument.
// Check actual rendered digits/letters, not just the inherited anchor colour.
function contrastRatio(first: string, second: string) {
  const luminance = (value: string) => {
    const rgb = value
      .match(/\d+(?:\.\d+)?/g)!
      .slice(0, 3)
      .map(Number);
    return rgb.reduce((sum, channel, index) => {
      const component = channel / 255;
      const linear =
        component <= 0.04045 ? component / 12.92 : ((component + 0.055) / 1.055) ** 2.4;
      return sum + linear * [0.2126, 0.7152, 0.0722][index]!;
    }, 0);
  };
  const sorted = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (sorted[0]! + 0.05) / (sorted[1]! + 0.05);
}

const strips = [
  '/work/cmos-standard-cells/?from=home&at=opening-note#course-evidence',
  '/work/moe-memory-wall/?from=resume&at=moe-memory-wall#prefetch-comparison',
];

async function checkStripContrast(mark: import('@playwright/test').Locator) {
  const colors = await mark.evaluate((element) => {
    const paint = (selector: string) => getComputedStyle(element.querySelector(selector)!).color;
    return {
      background: getComputedStyle(element).backgroundColor,
      items: [paint('strong'), paint('small'), paint('[data-back-label]')],
    };
  });
  expect(colors.background).toBe('rgb(251, 249, 239)');
  for (const color of colors.items)
    expect(contrastRatio(color, colors.background)).toBeGreaterThanOrEqual(4.5);
}

test('proof strip navigation keeps high contrast on pointer, press and keyboard beside both proof types', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  for (const url of strips) {
    await page.goto(url);
    const mark = page.locator('.proof-page-mark');
    const identity = mark.locator('.proof-page-mark__identity');
    const returnLink = mark.locator('.proof-page-mark__return');
    await checkStripContrast(mark);
    await identity.hover();
    await expect(identity.locator('strong')).toHaveCSS('color', 'rgb(22, 48, 158)');
    await expect(identity.locator('small')).toHaveCSS('color', 'rgb(22, 48, 158)');
    await expect(identity.locator('strong')).toHaveCSS('text-decoration-line', 'underline');
    await checkStripContrast(mark);
    await page.mouse.down();
    await expect(identity.locator('strong')).toHaveCSS('color', 'rgb(22, 48, 158)');
    await checkStripContrast(mark);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    await page.keyboard.press(tabKey);
    await identity.focus();
    await expect(identity).toBeFocused();
    await expect(identity.locator('strong')).toHaveCSS('color', 'rgb(22, 48, 158)');
    await expect(identity).toHaveCSS('outline-style', 'solid');
    await expect(identity).toHaveCSS('outline-color', 'rgb(36, 68, 196)');
    await checkStripContrast(mark);
    await page.keyboard.press(tabKey);
    await expect(returnLink).toBeFocused();
    await expect(returnLink).toHaveCSS('color', 'rgb(22, 48, 158)');
    await expect(returnLink).toHaveCSS('text-decoration-line', 'underline');
    await checkStripContrast(mark);
    await returnLink.evaluate((element) => element.blur());
    await returnLink.hover();
    await expect(returnLink).toHaveCSS('color', 'rgb(22, 48, 158)');
    await checkStripContrast(mark);
  }
});

test('tapping a proof identity retains contrast even if the browser keeps hover active', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    for (const url of strips) {
      await page.goto(new URL(url, baseURL).href);
      const mark = page.locator('.proof-page-mark');
      const identity = mark.locator('.proof-page-mark__identity');
      const returnLink = mark.locator('.proof-page-mark__return');
      await checkStripContrast(mark);
      await identity.tap();
      await expect(page).toHaveURL(/#case-overview$/);
      await checkStripContrast(mark);
      await returnLink.tap();
      await expect(page).toHaveURL(
        url.includes('cmos') ? /\/#opening-note$/ : /\/resume\/\?at=moe-memory-wall$/,
      );
    }
  } finally {
    await context.close();
  }
});

test('compact opening-note return keeps arrow adjacent and restores the exact Home origin', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/cmos-standard-cells/?from=home&at=opening-note#course-evidence');
  const link = page.locator('#course-evidence [data-proof-return]');
  await expect(link).toHaveAccessibleName('Opening note');
  await expect(link).toHaveAttribute('href', '/#opening-note');
  const g = await link.evaluate((element) => {
    const arrow = element.querySelector('[aria-hidden=true]')!.getBoundingClientRect();
    const label = element.querySelector('[data-back-label]')!;
    const range = document.createRange();
    range.setStart(label.firstChild!, 0);
    range.setEnd(label.firstChild!, 'Opening'.length);
    const bounds = range.getBoundingClientRect();
    const target = element.getBoundingClientRect();
    range.selectNodeContents(label);
    const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
    return { gap: bounds.left - arrow.right, width: target.width, height: target.height, lines };
  });
  expect(g.gap).toBeGreaterThanOrEqual(0);
  expect(g.gap).toBeLessThanOrEqual(6);
  expect(g.width).toBeGreaterThanOrEqual(44);
  expect(g.height).toBeGreaterThanOrEqual(44);
  expect(g.lines).toBeLessThanOrEqual(2);
  expect(g.height).toBeLessThanOrEqual(120);
  await link.click();
  await expect(page).toHaveURL(/\/#opening-note$/);
  await expect(page.locator('#opening-note')).toBeFocused();
});
