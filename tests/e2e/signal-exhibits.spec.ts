import { expect, test, type Locator } from '@playwright/test';

const projects = ['chronos-dsp', 'modulation-studio', 'life-os'];

const hasLocalPaint = (svg: Locator, suffix: string) =>
  svg.evaluate((element, suffix) => {
    const refs = [...element.querySelectorAll('[fill^="url(#"]')].map((node) =>
      node.getAttribute('fill')!.slice(5, -1),
    );
    return (
      refs.length > 0 &&
      refs.every((id) => id.endsWith(suffix) && element.querySelector(`[id="${id}"]`)) &&
      new Set([...document.querySelectorAll('[id]')].map((node) => node.id)).size ===
        document.querySelectorAll('[id]').length
    );
  }, suffix);

test('signal exhibits preserve readable leaf art and local gradient references in both clones', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  const leaf = page.locator('[data-work-leaf]');
  await page.locator('[data-view-btn=cards]').click();
  await expect(leaf).toBeHidden();
  await page.locator('[data-view-btn=index]').click();
  await expect(leaf).toBeVisible();
  for (const project of projects) {
    await page.locator(`#entry-${project} .work-item__row`).hover();
    await expect(leaf).toHaveAttribute('data-leaf-project', project);
    const svg = leaf.locator('svg');
    await expect(svg.locator('[data-layout=preview]')).toBeVisible();
    await expect(svg.locator('[data-layout=full], [data-layout=compact]')).toHaveCount(0);
    expect(await hasLocalPaint(svg, '-leaf')).toBe(true);
  }

  await page.locator('[data-view-btn=cards]').click();
  for (const project of projects) {
    const card = page.locator(`#project-${project} .project-visual__root`);
    await card.getByRole('button', { name: /Inspect/ }).click();
    const inspector = page.locator('.diagram-inspector__svg');
    await expect(inspector.locator('[data-layout=full]')).toBeVisible();
    await expect(inspector.locator('[data-layout=preview]')).toHaveCount(0);
    expect(await hasLocalPaint(inspector, '-inspector')).toBe(true);
    await page.keyboard.press('Escape');
    await expect(inspector).toHaveCount(0);
  }
});

test('compact signal thumbnails present human-sized labels instead of tiny full case art', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/?view=cards');
  await page.evaluate(() => document.fonts.ready);
  for (const project of projects) {
    const svg = page.locator(`#project-${project} .project-visual__root svg`).first();
    const preview = svg.locator('[data-layout=preview]');
    await expect(preview).toBeVisible();
    await expect(svg.locator('[data-layout=full]')).toBeHidden();
    const readable = await preview.evaluate((group) => {
      const viewport = group.closest('svg')!.getBoundingClientRect();
      const labels = [...group.querySelectorAll('text')].map((label) => ({
        box: label.getBoundingClientRect(),
        size: parseFloat(getComputedStyle(label).fontSize) * Math.abs(label.getScreenCTM()!.a),
      }));
      return (
        labels.length > 0 &&
        labels.every(
          ({ box, size }, i) =>
            size >= 12.5 &&
            box.left >= viewport.left - 1 &&
            box.right <= viewport.right + 1 &&
            box.top >= viewport.top - 1 &&
            box.bottom <= viewport.bottom + 1 &&
            labels
              .slice(i + 1)
              .every(
                ({ box: next }) =>
                  Math.min(box.right, next.right) - Math.max(box.left, next.left) <= 1 ||
                  Math.min(box.bottom, next.bottom) - Math.max(box.top, next.top) <= 1,
              ),
        )
      );
    });
    expect(readable, `${project} native preview labels`).toBe(true);
  }
});
