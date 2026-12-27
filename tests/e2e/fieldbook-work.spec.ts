import { expect, test } from '@playwright/test';
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('the domain register previews actual counts and leaves the first new result within reach', async ({
  page,
}) => {
  await page.goto('/work/?view=index');
  const cases = page.locator('[data-work-item]');
  expect(await cases.count()).toBe(12);
  for (const [category, label] of [
    ['vlsi', 'VLSI / ARCH'],
    ['dsp', 'DSP / RF'],
    ['systems', 'SYSTEMS'],
  ]) {
    const count = await page.locator('[data-work-item][data-category=' + category + ']').count();
    const tab = page.locator('[data-work-filter=' + category + ']');
    await expect(tab).toHaveAccessibleName(label + ' ' + count);
  }
  const last = page.locator('#entry-tasveer .work-item__row');
  await last.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(600);
  const systems = page.getByRole('button', { name: 'SYSTEMS 4', exact: true });
  await systems.click();
  const first = page.locator('#entry-kladde .work-item__row');
  await expect(first).toBeInViewport({ ratio: 1 });
  const tops = await first.evaluate((element) => ({
    row: element.getBoundingClientRect().top,
    toolbar: document.querySelector('[data-work-toolbar]')!.getBoundingClientRect().bottom,
  }));
  expect(tops.row).toBeGreaterThanOrEqual(tops.toolbar);
  await expect(systems).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-work-item]:visible')).toHaveCount(4);
  await first.click();
  await expect(page).toHaveURL(/category=systems&view=index$/);
  await page.locator('[data-work-return]').click();
  await expect(first).toBeFocused();
});
