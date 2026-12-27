import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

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
  const art = leaf.locator('[data-leaf-plate] svg');
  await expect(art).toBeVisible();
  expect(
    await art.evaluate((svg) => {
      const references = [...svg.querySelectorAll('[marker-end]')].map(
        (node) => node.getAttribute('marker-end')?.slice(5, -1) ?? '',
      );
      return (
        references.length > 0 &&
        references.every((id) => id.endsWith('-leaf') && svg.querySelector('[id="' + id + '"]')) &&
        new Set([...document.querySelectorAll('[id]')].map((node) => node.id)).size ===
          document.querySelectorAll('[id]').length
      );
    }),
  ).toBe(true);

  await expect(moe.locator('..')).toHaveAttribute('data-leaf-active', '');
  const cmos = page.locator('#entry-cmos-standard-cells .work-item__row');
  await cmos.focus();
  await expect(leaf).toHaveAttribute('data-leaf-project', 'cmos-standard-cells');
  await expect(leaf).toContainText('Layout checks + extracted simulation');
  await expect(leaf.locator('.project-visual__root')).toHaveCount(0);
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

test('the Work preview shares ink and caption styling with the detailed original case', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  await page.locator('#entry-moe-memory-wall .work-item__row').hover();
  const surface = async (figure: import('@playwright/test').Locator) =>
    figure.evaluate((element) => ({
      canvas: getComputedStyle(element.querySelector('svg')!).backgroundColor,
      paper: getComputedStyle(element).backgroundColor,
      caption: getComputedStyle(element.querySelector('figcaption')!).color,
      fills: [...element.querySelectorAll('svg [data-layout=preview] rect')].map(
        (node) => getComputedStyle(node).fill,
      ),
      excerpt: element.querySelector('svg [data-layout=preview]')?.textContent,
    }));
  const leaf = await surface(page.locator('[data-work-leaf] .project-visual__root'));
  await page.locator('[data-view-btn=cards]').click();
  const gallery = page.locator('#project-moe-memory-wall .project-visual__root');
  const card = await surface(gallery);
  await expect(gallery.getByRole('button', { name: /Inspect MoE Memory Wall/ })).toBeVisible();
  await page.goto('/work/moe-memory-wall/');
  const full = await surface(page.locator('.project-visual__root'));
  expect(leaf).toEqual(card);
  expect(leaf.fills.length).toBeGreaterThan(0);
  expect(full.excerpt).toBeUndefined();
  expect(card.canvas).toEqual(full.canvas);
  expect(card.paper).toEqual(full.paper);
  expect(card.caption).toEqual(full.caption);
  expect(full.canvas).not.toEqual(full.paper);
  expect(full.canvas).not.toEqual('rgba(0, 0, 0, 0)');
});
