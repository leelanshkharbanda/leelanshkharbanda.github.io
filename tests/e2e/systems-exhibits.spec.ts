import { expect, test, type Page, type Locator } from '@playwright/test';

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
    majorType: Math.min(
      ...text
        .filter(({ node }) => parseFloat(getComputedStyle(node).fontSize) >= 32)
        .map(({ node }) => parseFloat(getComputedStyle(node).fontSize) * scale),
    ),
    labels: text.map(({ node }) => node.textContent?.trim() ?? ''),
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

async function verifyAuthoredArt(art: Locator, sourcePage: Page, slug: string) {
  await expect(art).toBeVisible();
  const info = await art.evaluate(async (element) => {
    const src = element.getAttribute('src') ?? element.getAttribute('href')!;
    const decoded = new Image();
    decoded.src = src;
    await decoded.decode();
    const rect = element.getBoundingClientRect();
    const parent = element.closest('figure')!.getBoundingClientRect();
    return {
      src,
      url: decoded.src,
      natural: [decoded.naturalWidth, decoded.naturalHeight],
      declared: [element.getAttribute('width'), element.getAttribute('height')],
      box: { width: rect.width, height: rect.height },
      contained: rect.left >= parent.left - 1 && rect.right <= parent.right + 1,
    };
  });
  expect(info.src).toBe(`/exhibits/${slug}.svg`);
  expect(info.natural[0]).toBeGreaterThan(0);
  expect(info.natural[1]).toBeGreaterThan(0);
  expect(info.natural[0]! / info.natural[1]!).toBeCloseTo(960 / 460, 2);
  expect(info.declared).toEqual(['960', '460']);
  expect(info.contained).toBe(true);
  expect(info.box.width).toBeGreaterThan(280);
  expect(info.box.width / info.box.height).toBeCloseTo(960 / 460, 2);
  // Open the actual authored SVG, not a reconstructed approximation, at
  // its measured gallery display dimensions. External art remains testable.
  await sourcePage.setViewportSize({
    width: Math.floor(info.box.width),
    height: Math.ceil(info.box.height),
  });
  const response = await sourcePage.goto(info.url);
  // Firefox can report a 304 when the asset was already decoded in this context.
  expect([200, 304]).toContain(response?.status());
  const svg = sourcePage.locator('svg');
  await expect(svg).toHaveAttribute('viewBox', '0 0 960 460');
  await sourcePage.evaluate(() => document.fonts.ready);
  const geometry = await svg.evaluate(visibleArt);
  expect(geometry.labels.length).toBeGreaterThan(0);
  expect(geometry.outside, slug + ' clipping').toEqual([]);
  expect(geometry.overlaps, slug + ' overlaps').toEqual([]);
  // Minor register/diagram headings can be smaller; primary labels must
  // remain readable, and exact claims stay in the semantic caption/case.
  expect(geometry.minType, slug + ' minimum secondary label').toBeGreaterThanOrEqual(8.5);
  expect(geometry.majorType, slug + ' minimum primary label').toBeGreaterThanOrEqual(10.5);
  if (slug === 'hpc-boost') expect(geometry.labels).toEqual(['13 events', '4 counters']);
  else if (slug === 'moe-memory-wall')
    expect(geometry.labels).toEqual(['Experts', 'Copy', 'HBM cache']);
  else {
    expect(geometry.labels).toContain('ADDI x1,x0,5');
    const encodedAddi = (5 << 20) | (1 << 7) | 0x13;
    expect(geometry.labels).toContain(`0x${encodedAddi.toString(16).padStart(8, '0')}`);
    expect(geometry.labels).toContain('x1 = 5');
  }
}

test('the desktop Work leaf uses authored previews with unique document IDs', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  const sourcePage = await context.newPage();
  try {
    for (const slug of ['moe-memory-wall', 'hpc-boost', 'riscv-simulator']) {
      await page.locator(`#entry-${slug} .work-item__row`).focus();
      const leaf = page.locator(`[data-work-leaf][data-leaf-project="${slug}"]`);
      const img = leaf.locator('.illustrated-exhibit > img');
      await expect(img).toHaveAttribute('alt', /.+/);
      await expect(leaf.locator('.illustrated-exhibit figcaption')).not.toBeEmpty();
      await expect(leaf.locator('svg [data-layout]')).toHaveCount(0);
      await verifyAuthoredArt(img, sourcePage, slug);
      const ids = await page.evaluate(() =>
        [...document.querySelectorAll('[id]')].map((node) => node.id),
      );
      expect(new Set(ids).size).toBe(ids.length);
      await expect(page.locator(`#entry-${slug} .work-item__row`)).toHaveAttribute(
        'href',
        new RegExp(`/work/${slug}/`),
      );
    }
  } finally {
    await sourcePage.close();
  }
});

test('Work systems cards have readable authored art at real sizes and Inspect retains original detail', async ({
  page,
  context,
}) => {
  const sourcePage = await context.newPage();
  try {
    for (const width of [390, 768, 1024, 1440, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/work/?view=cards');
      await page.evaluate(() => document.fonts.ready);
      for (const slug of exhibits) {
        const figure = page.locator(`#project-${slug} .project-visual__root`);
        const svg = figure.locator('svg');
        await expect(svg.locator('[data-layout="preview"]')).toBeVisible();
        await expect(svg.locator('[data-layout="compact"]')).toBeHidden();
        await expect(svg.locator('title')).toHaveCount(0);
        await verifyAuthoredArt(svg.locator('[data-layout="preview"] > image'), sourcePage, slug);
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
  } finally {
    await sourcePage.close();
  }
});
