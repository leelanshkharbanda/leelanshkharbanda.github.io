import { expect, test } from '@playwright/test';

test('the phone résumé keeps all section jumps in one visible row without taking away direct PDF access', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/resume/', baseURL).href);
    const download = page.getByRole('link', { name: 'Download PDF' });
    const index = page.getByRole('navigation', { name: 'Jump to résumé section' });
    await expect(download).toBeVisible();
    await expect(index).toBeVisible();
    const links = index.getByRole('link');
    await expect(links).toHaveCount(5);
    const rects = await links.evaluateAll((items) =>
      items.map((link) => {
        const box = link.getBoundingClientRect();
        return [box.x, box.right, box.y, box.height];
      }),
    );
    expect(
      rects.every(([left, right, , height]) => left >= 0 && right <= 390 && height >= 44),
    ).toBe(true);
    expect(new Set(rects.map(([, , top]) => top)).size).toBe(1);
    await index.getByRole('link', { name: 'Projects' }).click();
    await expect(page).toHaveURL(/#resume-projects-title$/);
    await expect(
      page.getByRole('heading', { name: 'Selected engineering projects' }),
    ).toBeFocused();
  } finally {
    await context.close();
  }
});

test('the evidence number stays visible in a properly tappable expanded résumé note', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/resume/');
  const cue = page.locator('#resume-project-moe-memory-wall [data-resume-proof]');
  await cue.click();
  await expect(cue).toHaveAttribute('aria-expanded', 'true');
  await expect(cue.locator('.field-folio')).toHaveText('P-02');
  await expect(cue.locator('.field-folio')).toBeVisible();
  const close = page.locator('#resume-proof-moe-memory-wall [data-resume-proof-close]');
  for (const control of [cue, close]) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await close.click();
  await expect(cue).toBeFocused();
});

test('the About narrative immediately offers the evidence it mentions and a direct résumé handoff', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about/');
  const cv = page.locator('.atlas-profile-links').getByRole('link', { name: 'Résumé' });
  await expect(cv).toHaveAttribute('href', '/resume/');
  await page
    .locator('.atlas-profile-links')
    .getByRole('link', { name: 'Engineering notes' })
    .click();
  await expect(page).toHaveURL(/#story-title$/);
  expect(
    await page.evaluate(
      () =>
        document.querySelector('#notes-title')!.getBoundingClientRect().top <
        document.querySelector('.about-editorial__interests')!.getBoundingClientRect().top,
    ),
  ).toBe(true);
  const notes = page.locator('.about-editorial__notes');
  await expect(notes.getByRole('link').first()).toHaveAttribute('id', 'reading-hpc-boost');
  await page.locator('#reading-hpc-boost').click();
  await expect(page).toHaveURL(/\/work\/hpc-boost\/.*#ledger-title$/);
  await page.locator('[data-work-return]').click();
  await expect(page.locator('#reading-hpc-boost')).toBeFocused();
  await cv.click();
  await expect(page).toHaveURL(/\/resume\/$/);
});
