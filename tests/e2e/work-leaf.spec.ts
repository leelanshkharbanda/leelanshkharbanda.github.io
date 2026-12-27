import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { projectOrder } from '../../src/data/curation';

test('the reading leaf follows ordinary pointer and keyboard browsing without changing links', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  const leaf = page.locator('[data-work-leaf]');
  await expect(leaf).toBeVisible();
  await expect(leaf).toHaveAttribute('data-leaf-project', 'hpc-boost');
  const moe = page.locator('#entry-moe-memory-wall .work-item__row');
  await moe.hover();
  await expect(leaf).toHaveAttribute('data-leaf-project', 'moe-memory-wall');
  await expect(leaf).toContainText('16.65 vs 21.18 ms/tok (sim)');
  const art = leaf.locator('.illustrated-exhibit > img');
  await expect(art).toBeVisible();
  await expect(art).toHaveAttribute('src', '/exhibits/moe-memory-wall.svg');
  expect(
    await art.evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      const ids = [...document.querySelectorAll('[id]')].map((node) => node.id);
      return [image.naturalWidth / image.naturalHeight, new Set(ids).size === ids.length];
    }),
  ).toEqual([expect.closeTo(960 / 460, 2), true]);
  await expect(art).toHaveAttribute('width', '960');
  await expect(art).toHaveAttribute('height', '460');

  await expect(moe.locator('..')).toHaveAttribute('data-leaf-active', '');
  const cmos = page.locator('#entry-cmos-standard-cells .work-item__row');
  await cmos.focus();
  await expect(leaf).toHaveAttribute('data-leaf-project', 'cmos-standard-cells');
  await expect(leaf).toContainText('Layout checks + extracted simulation');
  await expect(leaf.locator('.project-visual__root')).toHaveCount(0);
  await expect(art).toHaveAttribute('src', '/exhibits/cmos-standard-cells.svg');
  await expect(cmos).toBeFocused();
  await expect(cmos).toHaveAttribute('href', /\/work\/cmos-standard-cells\//);
  await page.locator('[data-work-filter=systems]').click();
  await expect(leaf).toHaveAttribute('data-leaf-project', 'kladde');
  await expect(page.locator('[data-leaf-active]:visible')).toHaveCount(1);
  await page.locator('[data-view-btn=cards]').click();
  await expect(leaf).toBeHidden();
  await page.locator('[data-view-btn=index]').click();
  await expect(leaf).toBeVisible();
  await expect(leaf).toHaveAttribute('data-leaf-project', 'kladde');
  const row = page.locator('#entry-kladde .work-item__row');
  await row.click();
  await expect(page).toHaveURL(/\/work\/kladde\/\?category=systems&view=index$/);
  await page
    .locator('.field-case-masthead')
    .getByRole('link', { name: /Back to work/i })
    .click();
  await expect(row).toBeFocused();
  await expect(leaf).toHaveAttribute('data-leaf-project', 'kladde');
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual(
    [],
  );
});

test('the optional detail never occupies the phone index, with or without scripts', async ({
  browser,
  baseURL,
}) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({
      javaScriptEnabled,
      viewport: { width: 390, height: 664 },
    });
    try {
      const page = await context.newPage();
      await page.goto(baseURL! + '/work/');
      await expect(page.locator('[data-work-leaf]')).toBeHidden();
      await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
      await page.locator('#entry-cmos-standard-cells .work-item__row').click();
      await expect(page).toHaveURL(/\/work\/cmos-standard-cells\//);
    } finally {
      await context.close();
    }
  }
});

test('no-script desktop remains the ordinary complete index, not a static misleading selection', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL! + '/work/');
    await expect(page.locator('[data-work-leaf]')).toBeHidden();
    await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
    const link = page.locator('#entry-moe-memory-wall .work-item__row');
    await expect(link).toHaveAttribute('href', '/work/moe-memory-wall/');
    await link.click();
    await expect(page).toHaveURL(/\/work\/moe-memory-wall\/$/);
  } finally {
    await context.close();
  }
});

test('every Work leaf presents the same authored plate, accessible context and real route as its Card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  const surfaces = new Map<string, { src: string; alt: string | null; caption: string }>();
  for (const slug of projectOrder) {
    await page.locator(`#entry-${slug} .work-item__row`).focus();
    const leaf = page.locator(`[data-work-leaf][data-leaf-project="${slug}"]`);
    const figure = leaf.locator(`.illustrated-exhibit[data-project-exhibit="${slug}"]`);
    const image = figure.locator('img');
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('alt', /.+/);
    await expect(image).toHaveAttribute('src', `/exhibits/${slug}.svg`);
    const surface = await image.evaluate(async (element: HTMLImageElement) => {
      await element.decode();
      return {
        src: element.getAttribute('src')!,
        alt: element.getAttribute('alt'),
        caption: element.closest('figure')!.querySelector('figcaption')!.textContent!.trim(),
        dimensions: [element.naturalWidth, element.naturalHeight],
        declared: [element.getAttribute('width'), element.getAttribute('height')],
      };
    });
    expect(surface.dimensions[0]).toBeGreaterThan(0);
    expect(surface.dimensions[1]).toBeGreaterThan(0);
    expect(surface.dimensions[0]! / surface.dimensions[1]!).toBeCloseTo(960 / 460, 2);
    expect(surface.declared).toEqual(['960', '460']);
    surfaces.set(slug, { src: surface.src, alt: surface.alt, caption: surface.caption });
    const ids = await page.evaluate(() =>
      [...document.querySelectorAll('[id]')].map((node) => node.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
  }

  await page.locator('[data-view-btn=cards]').click();
  for (const slug of projectOrder) {
    const card = page.locator(`#project-${slug}`);
    const stage = card.locator('.project-card__stage');
    const art = stage.locator('.illustrated-exhibit > img, [data-layout="preview"] > image');
    await expect(art).toBeVisible();
    const surface = await art.evaluate(async (element) => {
      const src = element.getAttribute('src') ?? element.getAttribute('href')!;
      const image = new Image();
      image.src = src;
      await image.decode();
      const figure = element.closest('figure')!;
      return {
        src,
        alt:
          element.getAttribute('alt') ?? element.closest('svg')?.getAttribute('aria-label') ?? null,
        caption: (figure.querySelector('.project-visual__caption-text') ??
          figure.querySelector('figcaption'))!.textContent!.trim(),
        dimensions: [image.naturalWidth, image.naturalHeight],
        declared: [element.getAttribute('width'), element.getAttribute('height')],
      };
    });
    expect(surface.dimensions[0]).toBeGreaterThan(0);
    expect(surface.dimensions[1]).toBeGreaterThan(0);
    expect(surface.dimensions[0]! / surface.dimensions[1]!).toBeCloseTo(960 / 460, 2);
    expect(surface.declared).toEqual(['960', '460']);
    expect({ src: surface.src, alt: surface.alt, caption: surface.caption }).toEqual(
      surfaces.get(slug),
    );
  }

  const gallery = page.locator('#project-moe-memory-wall .project-visual__root');
  const inspect = gallery.getByRole('button', { name: /Inspect MoE Memory Wall/ });
  await expect(inspect).toBeVisible();
  await inspect.click();
  const inspected = page.locator('.diagram-inspector__svg');
  await expect(inspected.locator('[data-layout="preview"]')).toHaveCount(0);
  await expect(inspected.locator('[data-layout="full"]')).toBeVisible();
  await expect(inspected).toContainText('21.18 → 16.65 ms/token');
  await page.keyboard.press('Escape');
  await expect(inspect).toBeFocused();

  await page.goto('/work/moe-memory-wall/');
  const full = page.locator('.project-visual__root');
  await expect(full.locator('[data-layout="preview"]')).toHaveCount(0);
  await expect(full.locator('[data-layout="full"]')).toBeVisible();
  await expect(full).toContainText('16-CELL SCHEMATIC VIEW');
  await expect(full).toContainText('21.18 → 16.65 ms/token');
});
