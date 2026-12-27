import { expect, test } from '@playwright/test';

const exhibits = ['hpc-boost', 'moe-memory-wall', 'riscv-simulator'] as const;
const visibleArt = (svg: SVGSVGElement) => {
  const frame = svg.getBoundingClientRect();
  const text = [...svg.querySelectorAll('text')]
    .map((node) => ({ node, box: node.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && box.height > 0);
  const overlaps = text.flatMap(({ node, box }, i) =>
    text
      .slice(i + 1)
      .flatMap(({ node: other, box: otherBox }) =>
        Math.min(box.right, otherBox.right) - Math.max(box.left, otherBox.left) > 1 &&
        Math.min(box.bottom, otherBox.bottom) - Math.max(box.top, otherBox.top) > 1
          ? [`${node.textContent} / ${other.textContent}`]
          : [],
      ),
  );
  const outside = text
    .filter(
      ({ box }) =>
        box.x < frame.x - 1 ||
        box.y < frame.y - 1 ||
        box.right > frame.right + 1 ||
        box.bottom > frame.bottom + 1,
    )
    .map(({ node }) => node.textContent);
  const scale = Math.abs(svg.getScreenCTM()?.a ?? 1);
  return {
    outside,
    overlaps,
    minType: Math.min(
      ...text.map(({ node }) => parseFloat(getComputedStyle(node).fontSize) * scale),
    ),
  };
};

test('systems exhibits retain their distinct source evidence, exact tile states and responsive text geometry', async ({
  page,
}) => {
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const slug of exhibits) {
      await page.goto(`/work/${slug}/`);
      if (slug === 'riscv-simulator') await page.locator('#riscv-encoding summary').click();
      const figure = page.locator('.project-visual__root').first();
      const svg = figure.locator('svg');
      const layout = width === 320 ? 'compact' : 'full';
      await expect(figure.locator(`[data-layout="${layout}"]`)).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const geometry = await svg.evaluate(visibleArt);
      expect(geometry.overlaps, `${slug} ${width} collisions`).toEqual([]);
      expect(geometry.outside, `${slug} ${width} outside`).toEqual([]);
      if (width === 320)
        expect(geometry.minType, `${slug} rendered compact type`).toBeGreaterThanOrEqual(11.5);
      if (slug === 'hpc-boost') {
        await expect(svg).toContainText('45');
        await expect(svg).toContainText('225 PMU runs');
        await expect(svg).toContainText('0.889');
        await expect(svg).toContainText('HINDSIGHT ONLY');
        await expect(svg).toContainText('+0.0045');
      } else if (slug === 'moe-memory-wall') {
        await expect(svg).toContainText('16-CELL SCHEMATIC VIEW');
        await expect(svg).toContainText('1.27×');
        await expect(svg).toContainText('21.18 → 16.65 ms/token');
        const states = await svg.evaluate((element) =>
          ['full', 'compact'].map((variant) =>
            [
              ...element.querySelectorAll(
                `[data-layout="${variant}"] .memory-grid__cell[data-state]`,
              ),
            ].map((cell) => cell.getAttribute('data-state')),
          ),
        );
        expect(states[0]).toHaveLength(32);
        expect(states[1]).toEqual(states[0]);
      } else {
        const encodedAddi = (5 << 20) | (1 << 7) | 0x13;
        await expect(svg).toContainText(`0x${encodedAddi.toString(16).padStart(8, '0')}`);
        await expect(svg).toContainText('NO CYCLE TIMING');
      }
    }
  }
});

test('the 444px Work leaf uses authored preview art and preserves local SVG references', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  // The initial HPC leaf is rendered on the server; change selection first to exercise every cloned SVG.
  for (const slug of ['moe-memory-wall', 'hpc-boost', 'riscv-simulator']) {
    await page.locator(`#entry-${slug} .work-item__row`).focus();
    const leaf = page.locator(`[data-work-leaf][data-leaf-project="${slug}"]`);
    const svg = leaf.locator('svg');
    await expect(svg.locator('[data-layout="preview"]')).toBeVisible();
    await expect(svg.locator('[data-layout="full"], [data-layout="compact"]')).toHaveCount(0);
    await expect(svg.locator('title')).toHaveCount(0);
    const geometry = await svg.evaluate(visibleArt);
    expect(geometry.minType).toBeGreaterThanOrEqual(16);
    expect(geometry.overlaps).toEqual([]);
    expect(geometry.outside).toEqual([]);
    const references = await svg.evaluate((element) => {
      const ids = [...document.querySelectorAll('[id]')].map((node) => node.id);
      const local = [...element.querySelectorAll('*')].flatMap((node) =>
        [...node.attributes].flatMap(({ value }) =>
          [...value.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]),
        ),
      );
      return {
        unique: new Set(ids).size === ids.length,
        valid: local.every(
          (id) =>
            (id.endsWith('-leaf') || id.startsWith('project-visual-leaf-riscv-simulator-')) &&
            element.querySelector(`[id="${id}"]`),
        ),
        count: local.length,
      };
    });
    expect(references.unique).toBe(true);
    expect(references.valid).toBe(true);
    expect(references.count).toBeGreaterThan(0);
    await expect(page.locator(`#entry-${slug} .work-item__row`)).toHaveAttribute(
      'href',
      new RegExp(`/work/${slug}/`),
    );
  }
});

test('Work systems cards have readable authored art at real sizes and Inspect retains original detail', async ({
  page,
}) => {
  for (const width of [390, 768, 1024, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/work/?view=cards');
    await page.evaluate(() => document.fonts.ready);
    for (const slug of exhibits) {
      const figure = page.locator(`#project-${slug} .project-visual__root`);
      const svg = figure.locator('svg');
      await expect(svg.locator('[data-layout="preview"]')).toBeVisible();
      await expect(svg.locator('[data-layout="compact"]')).toHaveCount(0);
      await expect(svg.locator('title')).toHaveCount(0);
      const geometry = await svg.evaluate(visibleArt);
      expect(geometry.outside, slug + ' ' + width + ' clipping').toEqual([]);
      expect(geometry.overlaps, slug + ' ' + width + ' overlaps').toEqual([]);
      expect(geometry.minType, slug + ' ' + width + ' minimum label').toBeGreaterThanOrEqual(11.8);
      await expect(svg).toHaveAttribute('aria-label', /.+/);
      await expect(svg.locator('desc')).toHaveCount(0);
      const button = figure.locator('[data-diagram-inspect]');
      if (slug === 'riscv-simulator') {
        await expect(button).toHaveCount(0);
        await expect(svg.locator('[data-layout="full"]')).toHaveCount(0);
        continue;
      }
      await expect(svg.locator('[data-layout="full"]')).toBeHidden();
      const target = await button.boundingBox();
      expect(target?.height).toBeGreaterThanOrEqual(44);
      if (width !== 390 && width !== 1440) continue;
      const original = await figure.getAttribute('data-original-alt');
      const originalCaption = await figure.getAttribute('data-original-caption');
      await button.click();
      const detail = page.locator('.diagram-inspector__svg');
      await expect(detail.locator('[data-layout="full"]')).toBeVisible();
      await expect(detail.locator('[data-layout="preview"]')).toHaveCount(0);
      await expect(detail).toHaveAttribute('aria-label', original!);
      await expect(detail.locator('desc')).toHaveText(
        (await figure.getAttribute('data-original-description'))!,
      );
      await expect(page.locator('#diagram-inspector-caption')).toContainText(originalCaption!);
      await page.keyboard.press('Escape');
      await expect(button).toBeFocused();
      await expect(svg.locator('[data-layout="preview"]')).toBeVisible();
    }
  }
});
