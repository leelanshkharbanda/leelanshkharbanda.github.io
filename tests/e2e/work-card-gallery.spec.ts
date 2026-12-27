import { expect, test } from '@playwright/test';

/* Reproduces the owner's collapsed Earlier work artwork in the actual Cards
 * route, including a view switch. A valid SVG is not necessarily visible. */
test('every Earlier work exhibit occupies a real, readable frame', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/?view=index');
  await page.locator('[data-view-btn="cards"]').click();
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'cards');

  const gallery = page.locator('[data-archive-list]');
  await gallery.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const cards = gallery.locator('[data-project-card]');
  await expect(cards).toHaveCount(3);

  const frames = await cards.evaluateAll((items) =>
    items.map((card) => {
      const frame = card.querySelector<HTMLElement>(
        '.project-visual__svg, .illustrated-exhibit > img',
      )!;
      return {
        id: card.getAttribute('data-project'),
        cardWidth: card.getBoundingClientRect().width,
        width: frame.getBoundingClientRect().width,
        height: frame.getBoundingClientRect().height,
        top: frame.getBoundingClientRect().top,
        bottom: frame.getBoundingClientRect().bottom,
      };
    }),
  );
  for (const frame of frames) {
    expect(frame.width / frame.cardWidth, frame.id!).toBeGreaterThan(0.7);
    expect(frame.height, frame.id!).toBeGreaterThan(100);
  }

  // The three evidence frames belong to one row: different artwork must
  // not put the neighbouring captions and body on different reading levels.
  expect(
    Math.max(...frames.map((f) => f.top)) - Math.min(...frames.map((f) => f.top)),
  ).toBeLessThan(3);
  expect(
    Math.max(...frames.map((f) => f.bottom)) - Math.min(...frames.map((f) => f.bottom)),
  ).toBeLessThan(3);

  // A user who enters directly gets the same gallery, not a layout that only
  // happens to recover after an input or further scroll.
  await page.goto('/work/?view=cards');
  await page.locator('[data-archive-list]').scrollIntoViewIfNeeded();
  const rv = page.locator('#project-riscv-simulator .project-visual__svg');
  await expect(rv).toBeVisible();
  expect((await rv.boundingBox())!.width).toBeGreaterThan(250);
});

test('all visible project exhibits fit their card from narrow phone to wide desktop', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [390, 840, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/work/?view=cards');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('[data-project-card]');
    await expect(cards).toHaveCount(12);
    for (const card of await cards.all()) {
      await card.scrollIntoViewIfNeeded();
      const sizes = await card.evaluate((el) => {
        const boundary = el.getBoundingClientRect();
        const art = el.querySelector<HTMLElement>(
          '.project-visual__svg, .illustrated-exhibit > img',
        );
        const frame = art?.getBoundingClientRect();
        return {
          id: el.getAttribute('data-project'),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          left: frame ? frame.left - boundary.left : 0,
          right: frame ? boundary.right - frame.right : 0,
          artWidth: frame?.width ?? 0,
          artHeight: frame?.height ?? 0,
        };
      });
      expect(sizes.overflow, `${width}: ${sizes.id}`).toBe(false);
      expect(sizes.left, `${width}: ${sizes.id}`).toBeGreaterThanOrEqual(-1);
      expect(sizes.right, `${width}: ${sizes.id}`).toBeGreaterThanOrEqual(-1);
      expect(sizes.artWidth, `${width}: ${sizes.id}`).toBeGreaterThan(170);
      expect(sizes.artHeight, `${width}: ${sizes.id}`).toBeGreaterThan(85);
      expect(sizes.artWidth / sizes.artHeight, `${width}: ${sizes.id} aspect`).toBeCloseTo(
        960 / 460,
        1,
      );
      const source = card.locator(
        '.project-visual__root svg [data-layout=preview] > image, .illustrated-exhibit > img',
      );
      await expect(source).toHaveCount(1);
      await expect(source).toBeVisible();
      const dimensions = await source.evaluate(async (element) => {
        const uri = element.getAttribute('href') ?? element.getAttribute('src')!;
        const response = await fetch(uri);
        const xml = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
        const image = new Image();
        image.src = uri;
        await image.decode();
        return {
          uri,
          loaded: response.ok && image.naturalWidth > 0 && image.naturalHeight > 0,
          viewBox: xml.documentElement.getAttribute('viewBox'),
        };
      });
      expect(dimensions).toEqual({
        uri: `/exhibits/${sizes.id}.svg`,
        loaded: true,
        viewBox: '0 0 960 460',
      });
    }
  }
});

test('all twelve index leaves share the corresponding illustrated exhibit and preserve ordinary row navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  const rows = page.locator('.work-item__row:visible');
  await expect(rows).toHaveCount(12);
  const ids = await rows.evaluateAll((items) =>
    items.map((row) => row.closest<HTMLElement>('[data-work-item]')!.dataset.flipId!),
  );
  expect(new Set(ids).size).toBe(12);
  for (const id of ids) {
    const row = page.locator(`#entry-${id} .work-item__row`);
    await row.focus();
    await expect(row).toBeFocused();
    await expect(row).toHaveAttribute('href', `/work/${id}/?view=index`);
    const leaf = page.locator(`[data-work-leaf][data-leaf-project="${id}"]`);
    const art = leaf.locator('.illustrated-exhibit > img');
    await expect(art).toBeVisible();
    await expect(art).toHaveAttribute('src', `/exhibits/${id}.svg`);
    await expect(art).toHaveAttribute('width', '960');
    await expect(art).toHaveAttribute('height', '460');
    await expect(art).toHaveAttribute('alt', /\S/);
    const ratio = await art.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(ratio).toBeCloseTo(960 / 460, 1);
  }
});
