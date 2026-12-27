import { expect, test } from '@playwright/test';

const workInteractionChunk = /\/_astro\/index\.astro_astro_type_script_index_0_lang\.[^/]+\.js$/;
const scenarios = [
  {
    name: 'explicit Cards',
    query: '?view=cards',
    saved: 'index',
    blocked: false,
    expected: 'cards',
  },
  { name: 'saved Cards', query: '', saved: 'cards', blocked: false, expected: 'cards' },
  {
    name: 'explicit Index overrides saved Cards',
    query: '?view=index',
    saved: 'cards',
    blocked: false,
    expected: 'index',
  },
  {
    name: 'invalid view uses saved Cards',
    query: '?view=invalid',
    saved: 'cards',
    blocked: false,
    expected: 'cards',
  },
  {
    name: 'invalid view and blocked storage fall back to Index',
    query: '?view=invalid',
    saved: 'cards',
    blocked: true,
    expected: 'index',
  },
  {
    name: 'explicit Cards survives blocked storage',
    query: '?view=cards',
    saved: 'index',
    blocked: true,
    expected: 'cards',
  },
] as const;

for (const scenario of scenarios) {
  test(`parser-time Work view: ${scenario.name}`, async ({ page }) => {
    await page.addInitScript(({ saved, blocked }) => {
      localStorage.setItem('portfolio-work-view', saved);
      if (blocked) {
        const getItem = Storage.prototype.getItem;
        Storage.prototype.getItem = function (key) {
          if (key === 'portfolio-work-view') throw new Error('Storage unavailable');
          return getItem.call(this, key);
        };
      }
    }, scenario);

    // Leave only the parser-inline bootstrap and static work markup available,
    // so a delayed interaction module cannot disguise the initial state.
    let blockedModules = 0;
    await page.route(workInteractionChunk, async (route) => {
      blockedModules += 1;
      await route.abort();
    });
    await page.goto('/work/' + scenario.query);
    await expect.poll(() => blockedModules).toBeGreaterThan(0);
    const grid = page.locator('[data-work-grid]');
    await expect(grid).toHaveAttribute('data-view', scenario.expected);
    await expect(page.locator(`[data-view-btn="${scenario.expected}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(
      page.locator(`[data-view-btn]:not([data-view-btn="${scenario.expected}"])`),
    ).toHaveAttribute('aria-pressed', 'false');
    if (scenario.expected === 'cards') {
      await expect(page.locator('[data-project-card]:visible')).toHaveCount(12);
      await expect(page.locator('.work-item__row:visible')).toHaveCount(0);
    } else {
      await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
      await expect(page.locator('[data-project-card]:visible')).toHaveCount(0);
    }
  });
}

test('without JavaScript the Work index remains twelve native project links', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/work/?view=cards');
    await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'index');
    await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
    await expect(page.locator('[data-view-btn="index"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-project-card]:visible')).toHaveCount(0);
  } finally {
    await context.close();
  }
});
