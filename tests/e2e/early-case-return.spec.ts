import { expect, test, type BrowserContext } from '@playwright/test';

async function holdScripts(context: BrowserContext, match: (url: URL) => boolean) {
  let release!: () => void;
  let held = 0;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await context.route('**/_astro/*.js', async (route) => {
    if (match(new URL(route.request().url()))) {
      held += 1;
      await gate;
    }
    await route.continue().catch(() => {
      // A fast Back can cancel the old document's module request.
    });
  });
  return { release, count: () => held };
}

test('a trusted Back tap on the first case paint preserves the exact Work query before case code loads', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  // The MoE comparison module is genuinely route-local and delays page-load.
  const blocked = await holdScripts(context, (url) =>
    /PrefetchComparison.*\.js$/.test(url.pathname),
  );
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      const events: { href: string | null; type: string; trusted?: boolean }[] = [];
      Object.assign(window, { earlyReturns: events });
      document.addEventListener('astro:after-swap', () => {
        const back = document.querySelector('[data-work-return]');
        if (back) events.push({ type: 'swap', href: back.getAttribute('href') });
      });
      document.addEventListener(
        'click',
        (event) => {
          const link = (event.target as Element | null)?.closest('[data-work-return]');
          if (link)
            events.push({ type: 'tap', href: link.getAttribute('href'), trusted: event.isTrusted });
        },
        true,
      );
    });
    await page.goto('/work/?category=vlsi&view=index');
    const row = page.locator('#entry-moe-memory-wall .work-item__row');
    await row.scrollIntoViewIfNeeded();
    const rowBox = (await row.boundingBox())!;
    await page.touchscreen.tap(rowBox.x + rowBox.width / 2, rowBox.y + rowBox.height / 2);
    await page.waitForURL((url) => url.pathname === '/work/moe-memory-wall/', {
      waitUntil: 'commit',
    });
    const back = page.locator('[data-work-return]');
    await back.waitFor({ state: 'visible' });
    await expect.poll(blocked.count).toBeGreaterThan(0);
    const expected = '/work/?category=vlsi&view=index&at=moe-memory-wall';
    // A single read, not a retry that could wait out a slow hydration.
    expect(await back.getAttribute('href')).toBe(expected);
    const box = (await back.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(664);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    blocked.release();
    await expect(page).toHaveURL(
      new RegExp('/work/\\?category=vlsi&view=index&at=moe-memory-wall$'),
    );
    await expect(row).toBeFocused();
    const events = await page.evaluate(
      () =>
        (window as unknown as { earlyReturns: { type: string; href: string; trusted?: boolean }[] })
          .earlyReturns,
    );
    expect(events).toContainEqual({ type: 'swap', href: expected });
    expect(events).toContainEqual({ type: 'tap', href: expected, trusted: true });
  } finally {
    blocked.release();
    await context.close();
  }
});

test('direct cold proof links point to the correct Home origin before any downloaded scripts execute', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const blocked = await holdScripts(context, () => true);
  const page = await context.newPage();
  try {
    await page.goto(
      '/work/moe-memory-wall/?from=home&at=atlas-entry-moe-memory-wall#prefetch-comparison',
      {
        waitUntil: 'commit',
      },
    );
    const back = page.locator('[data-proof-return]');
    await back.waitFor({ state: 'visible' });
    expect(blocked.count()).toBeGreaterThan(0);
    expect(await back.getAttribute('href')).toBe('/#atlas-entry-moe-memory-wall');
    expect(await back.innerText()).toContain('Project atlas');
    await back.scrollIntoViewIfNeeded();
    const box = (await back.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    blocked.release();
    await expect(page).toHaveURL(/\/#atlas-entry-moe-memory-wall$/);
    await expect(page.locator('#atlas-entry-moe-memory-wall')).toBeInViewport();
  } finally {
    blocked.release();
    await context.close();
  }
});
