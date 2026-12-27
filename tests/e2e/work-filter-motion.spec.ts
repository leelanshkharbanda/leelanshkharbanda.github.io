import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const width of [390, 1440]) {
  test(`normal-motion category changes expose one non-overlapping current set at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/work/?view=index');
    const status = page.locator('[data-work-status]');
    await expect(status).toContainText('Showing 12 projects');
    const cards = page.locator('[data-view-btn=cards]');
    const index = page.locator('[data-view-btn=index]');
    // Deliberately warm the view morph; the failure only happened after it loaded.
    const loaded = page.waitForResponse((response) =>
      /\/_astro\/Flip\.[^/]+\.js$/.test(response.url()),
    );
    await cards.hover();
    await loaded;
    await cards.click();
    // Interrupt an in-progress view change with a new filter, then again.
    for (const [category, count] of [
      ['dsp', 3],
      ['vlsi', 5],
      ['systems', 4],
    ] as const) {
      await page.locator('[data-work-filter=' + category + ']').click();
      const frames = await page.evaluate(async () => {
        const snapshots = [];
        for (let i = 0; i < 4; ++i) {
          const visible = [...document.querySelectorAll<HTMLElement>('[data-work-item]')].filter(
            (item) =>
              item.getBoundingClientRect().width > 0 && getComputedStyle(item).display !== 'none',
          );
          const rectangles = visible.map((item) => item.getBoundingClientRect());
          const overlap = rectangles.some((a, i) =>
            rectangles
              .slice(i + 1)
              .some(
                (b) =>
                  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
              ),
          );
          snapshots.push({
            categories: visible.map((item) => item.dataset.category),
            transforms: visible.map((item) => getComputedStyle(item).transform),
            absolute: visible.map((item) => getComputedStyle(item).position === 'absolute'),
            overlap,
          });
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        }
        return snapshots;
      });
      for (const frame of frames) {
        expect(frame.categories).toEqual(Array(count).fill(category));
        expect(frame.absolute).not.toContain(true);
        expect(frame.overlap).toBe(false);
        expect(frame.transforms).toEqual(Array(count).fill('none'));
      }
      await expect(page.locator('[data-work-filter=' + category + ']')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(status).toContainText('Showing ' + count + ' projects');
      if (category === 'dsp') await index.click(); // interrupt the same-item view morph too
    }
  });
}

for (const large of [false, true]) {
  for (const view of ['index', 'cards']) {
    test(`visible filter counts agree with spoken labels (${large ? '320px large text' : 'normal phone'}, ${view})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: large ? 320 : 390, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/work/?view=' + view);
      if (large) await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      for (const [category, label] of [
        ['vlsi', 'VLSI / ARCH 5'],
        ['dsp', 'DSP / RF 3'],
        ['systems', 'SYSTEMS 4'],
      ]) {
        await expect(page.locator('[data-work-filter=' + category + ']')).toHaveAccessibleName(
          label,
        );
      }
      const audit = await new AxeBuilder({ page }).analyze();
      expect(
        audit.violations.filter(
          (v) =>
            v.id === 'label-content-name-mismatch' ||
            ['serious', 'critical'].includes(v.impact || ''),
        ),
      ).toEqual([]);
    });
  }
}
