import { expect, test, type Page } from '@playwright/test';

// scrollWidth alone misses a word whose final letters wrap inside the grid.
async function measuredName(page: Page) {
  return page.locator('.hero-highlight').evaluate((name) => {
    const range = document.createRange();
    const textRects: DOMRect[] = [];
    for (const node of name.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
      range.selectNodeContents(node);
      textRects.push(...Array.from(range.getClientRects()).filter((rect) => rect.width > 1));
    }
    const copy = name.closest('.hero-copy')!.getBoundingClientRect();
    const underline = name.querySelector('svg')!.getBoundingClientRect();
    const text = textRects[0];
    return {
      lines: textRects.length,
      withinCopy: !!text && text.right <= copy.right + 1,
      underlineAttached:
        !!text &&
        Math.abs(underline.left - text.left) < 8 &&
        Math.abs(underline.right - text.right) < 8,
      fontPx: Number.parseFloat(getComputedStyle(name).fontSize),
    };
  });
}

test('the Home name and underline fit the actual column across responsive resizing', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 720, 768, 900, 960, 961, 1024, 1152, 1280, 1440, 1600, 2048]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => measuredName(page), { message: `name geometry at ${width} CSS pixels` })
      .toMatchObject({ lines: 1, withinCopy: true, underlineAttached: true });
    // A wide desktop should retain a display-size heading, not squeeze it into body type.
    if (width >= 1440) expect((await measuredName(page)).fontPx).toBeGreaterThan(110);
  }
});

test('the Home name survives a missing display font and script-free rendering', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 2048, height: 900 },
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  let blockedFonts = 0;
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'font') {
      blockedFonts += 1;
      await route.abort();
    } else await route.continue();
  });
  await page.goto('/');
  // Firefox's FontFaceSet.ready may remain unresolved when all faces are
  // deliberately aborted in a script-free context; test the actual fallback.
  await expect.poll(() => blockedFonts).toBeGreaterThan(0);
  for (const width of [2048, 1600, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => measuredName(page))
      .toMatchObject({
        lines: 1,
        withinCopy: true,
        underlineAttached: true,
      });
  }
  await context.close();
});
