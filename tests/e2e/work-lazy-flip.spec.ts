import { expect, test } from '@playwright/test';

const flipChunk = /\/_astro\/Flip\.[^/]+\.js$/;

test('a cold optional animation cannot delay Cards, filtering or the contextual return', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let requests = 0;
  let release = () => {};
  let routeFinished = () => {};
  const finished = new Promise<void>((resolve) => (routeFinished = resolve));
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(flipChunk, async (route) => {
    requests += 1;
    await held;
    try {
      await route.continue();
    } finally {
      routeFinished();
    }
  });
  try {
    await page.goto('/work/');
    await expect(page.locator('[data-work-status]')).toContainText(
      'Showing 12 projects in index view.',
    );
    const grid = page.locator('[data-work-grid]');
    await expect(grid).toHaveAttribute('data-view', 'index');
    await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
    expect(requests).toBe(0);

    const cards = page.locator('[data-view-btn="cards"]');
    await cards.focus();
    await expect.poll(() => requests).toBe(1);
    await page.keyboard.press('Enter');
    await expect(grid).toHaveAttribute('data-view', 'cards');
    await expect(page.locator('[data-project-card]:visible')).toHaveCount(12);
    await expect(cards).toBeFocused();

    await page.locator('[data-work-filter="vlsi"]').click();
    const link = page.locator('#entry-moe-memory-wall .project-card h3 a');
    await expect(link).toHaveAttribute('href', '/work/moe-memory-wall/?category=vlsi&view=cards');
    await link.click();
    await page.locator('[data-work-return]').click();
    await expect(page).toHaveURL(/\/work\/\?category=vlsi&view=cards&at=moe-memory-wall$/);
    await expect(grid).toHaveAttribute('data-view', 'cards');
    await expect(link).toBeFocused();
    await page.locator('[data-view-btn="index"]').click();
    await expect(page.locator('#entry-moe-memory-wall .work-item__row')).toHaveAttribute(
      'href',
      '/work/moe-memory-wall/?category=vlsi&view=index',
    );
  } finally {
    release();
    if (requests) await finished;
  }
});

test('reduced-motion Work controls never request the optional animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let requests = 0;
  await page.route(flipChunk, async (route) => {
    requests += 1;
    await route.continue();
  });
  await page.goto('/work/');
  await expect(page.locator('[data-work-status]')).toContainText(
    'Showing 12 projects in index view.',
  );
  await page.locator('[data-view-btn="cards"]').click();
  await expect(page.locator('[data-project-card]:visible')).toHaveCount(12);
  await page.locator('[data-work-filter="vlsi"]').click();
  await expect(page.locator('[data-project-card]:visible')).toHaveCount(5);
  await page.locator('[data-view-btn="index"]').click();
  await expect(page.locator('.work-item__row:visible')).toHaveCount(5);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  expect(requests).toBe(0);
});

test('a missing optional animation does not prevent subsequent Work interactions', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let requests = 0;
  await page.route(flipChunk, async (route) => {
    requests += 1;
    await route.abort();
  });
  await page.goto('/work/');
  await expect(page.locator('[data-work-status]')).toContainText(
    'Showing 12 projects in index view.',
  );
  await page.locator('[data-view-btn="cards"]').click();
  await expect(page.locator('[data-project-card]:visible')).toHaveCount(12);
  await expect.poll(() => requests).toBeGreaterThan(0);
  await page.locator('[data-work-filter="vlsi"]').click();
  await expect(page.locator('[data-project-card]:visible')).toHaveCount(5);
  await page.locator('[data-view-btn="index"]').click();
  await expect(page.locator('.work-item__row:visible')).toHaveCount(5);
});
