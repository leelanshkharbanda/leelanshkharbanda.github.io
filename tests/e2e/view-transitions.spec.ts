import { expect, test } from '@playwright/test';

test('project visuals toggle named view-transition only under motion and navigate via client router', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('/work/?view=cards');
  const visuals = page.locator('.project-visual__root');
  const initialNames = await visuals.evaluateAll((items) =>
    items.map((item) => getComputedStyle(item).viewTransitionName),
  );
  expect(initialNames.every((name) => name === 'none')).toBe(true);

  await page.locator('#project-hpc-boost').hover();
  await expect(visuals.first()).toHaveCSS('view-transition-name', 'project-hpc-boost');
  await expect(visuals.nth(1)).toHaveCSS('view-transition-name', 'none');
  await page.mouse.move(0, 0);
  await expect(visuals.first()).toHaveCSS('view-transition-name', 'none');

  const title = page.locator('#project-hpc-boost h3 a');
  await title.focus();
  await expect(visuals.first()).toHaveCSS('view-transition-name', 'project-hpc-boost');
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/work\/hpc-boost\/\?view=cards$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('HPC-Boost');
  await expect(page.locator('.case-body > .project-visual__root')).toHaveCSS(
    'view-transition-name',
    'project-hpc-boost',
  );
  expect(consoleErrors).toEqual([]);
});

test('manual reduced motion clears shared view-transition names across navigation', async ({
  page,
}) => {
  await page.goto('/work/?view=cards');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.locator('#project-chronos-dsp h3 a').focus();
  await expect(page.locator('#project-chronos-dsp .project-visual__root')).toHaveCSS(
    'view-transition-name',
    'none',
  );

  await page.locator('#project-chronos-dsp h3 a').click();
  await page.waitForURL(/\/work\/chronos-dsp\/\?view=cards$/);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await expect(page.locator('.case-body > .project-visual__root')).toHaveCSS(
    'view-transition-name',
    'none',
  );
});

test('OS reduced motion clears shared view-transition names and routes cleanly', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/?view=cards');
  await page.locator('#project-chronos-dsp h3 a').focus();
  await expect(page.locator('#project-chronos-dsp .project-visual__root')).toHaveCSS(
    'view-transition-name',
    'none',
  );
  await page.locator('#project-chronos-dsp h3 a').click();
  await page.waitForURL(/\/work\/chronos-dsp\/\?view=cards$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chronos-DSP');
  await expect(page.locator('.case-body > .project-visual__root')).toHaveCSS(
    'view-transition-name',
    'none',
  );
});

test('five-cycle client router navigation leaves zero errors and clean persistent islands', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await page.evaluate(() => {
    (window as unknown as { __ditherEl?: Element | null }).__ditherEl =
      document.querySelector('[data-dither-field]');
  });

  for (let cycle = 0; cycle < 5; cycle += 1) {
    await page.locator('.desktop-nav .atlas-nav-list a[href="/work/"]').click();
    await page.waitForURL('**/work/');
    await page.locator('#entry-chronos-dsp .work-item__row').click();
    await page.waitForURL(/\/work\/chronos-dsp\/\?view=index$/);
    await page.locator('.desktop-nav .atlas-nav-list a[href="/about/"]').click();
    await page.waitForURL('**/about/');
    await page.locator('.desktop-nav .atlas-nav-list a[href="/resume/"]').click();
    await page.waitForURL('**/resume/');
    await page.locator('.identity-link').click();
    await page.waitForURL(/\/$/);
  }

  expect(
    await page.evaluate(
      () =>
        document.querySelector('[data-dither-field]') ===
        (window as unknown as { __ditherEl?: Element | null }).__ditherEl,
    ),
  ).toBe(true);
  await expect(page.getByRole('button', { name: 'Send pulse' })).toBeEnabled();
  await page.getByRole('button', { name: 'Send pulse' }).click();
  await expect(page.locator('[data-signal-toy]')).toHaveAttribute('data-pulse', /running|complete/);
  expect(errors).toEqual([]);
});

test('reduced-motion navigation skips animation without an unhandled abort', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.locator('.desktop-nav .atlas-nav-list a[href="/work/"]').click();
  await expect(page).toHaveURL(/\/work\/$/);
  await expect(page.locator('[data-work-toolbar]')).toBeVisible();
  await page.locator('.identity-link').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('[data-magnetic]').first()).toBeVisible();
  expect(errors).toEqual([]);
});
