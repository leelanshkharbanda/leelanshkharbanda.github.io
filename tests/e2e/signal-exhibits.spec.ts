import { expect, test, type Locator } from '@playwright/test';

const projects = ['chronos-dsp', 'modulation-studio', 'life-os'] as const;
const evidence = {
  'chronos-dsp': {
    excerpt: /Illustrated L-corridor propagation.*transmitter, receiver.*candidate signal routes/,
    original: /Signal-path diagram.*multipath rays.*QPSK/,
    height: 430,
    capture: '/chronos-l-corridor-preview.webp',
    captureCaption: /L-corridor simulation.*v3\.2\.0.*3D workbench/i,
  },
  'modulation-studio': {
    excerpt:
      /Illustrated signal instrument.*baseband and modulated waveform.*not measured hardware/,
    original: /Three-panel constellation.*clean QPSK symbols.*recovered receiver decisions/,
    height: 370,
    capture: '/modulation-carrier-offset-preview.webp',
    captureCaption: /Carrier Offset Stress.*QPSK.*16-QAM.*simulated/i,
  },
  'life-os': {
    excerpt: /Local record cards.*recall.*next action.*feedback/,
    original: /Desktop architecture.*Tauri IPC.*SQLite.*LanceDB/,
    height: 460,
    capture: null,
    captureCaption: null,
  },
} as const;
type Project = (typeof projects)[number];

async function checkCardPreview(svg: Locator, project: Project) {
  const image = svg.locator('[data-layout=preview] > image');
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('href', `/exhibits/${project}.svg`);
  await expect(svg).toHaveAccessibleName(evidence[project].excerpt);
  await expect(svg.locator('[data-inspect-art]')).toBeHidden();
  const geometry = await image.evaluate(async (node) => {
    const artwork = node as unknown as SVGImageElement;
    const viewport = artwork.ownerSVGElement!;
    const source = new Image();
    source.src = artwork.href.baseVal;
    await source.decode();
    const box = artwork.getBBox();
    const view = viewport.viewBox.baseVal;
    const screen = artwork.getBoundingClientRect();
    const svgBox = viewport.getBoundingClientRect();
    return {
      pixels: [source.naturalWidth, source.naturalHeight],
      image: [box.x, box.y, box.width, box.height],
      view: [view.x, view.y, view.width, view.height],
      meet:
        artwork.preserveAspectRatio.baseVal.meetOrSlice ===
        SVGPreserveAspectRatio.SVG_MEETORSLICE_MEET,
      fits:
        screen.left >= svgBox.left - 1 &&
        screen.top >= svgBox.top - 1 &&
        screen.right <= svgBox.right + 1 &&
        screen.bottom <= svgBox.bottom + 1,
    };
  });
  expect(geometry).toEqual({
    pixels: [960, 460],
    image: [0, 0, 960, 460],
    view: [0, 0, 960, 460],
    meet: true,
    fits: true,
  });
}

async function checkLeafPreview(leaf: Locator, project: Project) {
  const figure = leaf.locator(`.illustrated-exhibit[data-project-exhibit="${project}"]`);
  const image = figure.getByRole('img');
  await expect(figure).toBeVisible();
  await expect(image).toHaveAttribute('src', `/exhibits/${project}.svg`);
  await expect(image).toHaveAccessibleName(evidence[project].excerpt);
  expect(
    await image.evaluate(async (node) => {
      const img = node as HTMLImageElement;
      await img.decode();
      const bounds = img.getBoundingClientRect();
      const figure = img.closest('figure')!.getBoundingClientRect();
      return {
        dimensions: [img.naturalWidth, img.naturalHeight],
        proportion: Math.abs(bounds.width / bounds.height - 960 / 460) < 0.02,
        fits:
          bounds.left >= figure.left - 1 &&
          bounds.right <= figure.right + 1 &&
          bounds.top >= figure.top - 1 &&
          bounds.bottom <= figure.bottom + 1,
      };
    }),
  ).toEqual({ dimensions: [960, 460], proportion: true, fits: true });
  await expect(figure.locator('svg, button, a')).toHaveCount(0);
}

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

test('signal illustrations match cards and index leaf while inspectors restore complete original evidence', async ({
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
    await checkLeafPreview(leaf, project);
  }

  await page.locator('[data-view-btn=cards]').click();
  for (const project of projects) {
    const card = page.locator(`#project-${project} .project-visual__root`);
    await checkCardPreview(card.locator('svg'), project);
    await card.getByRole('button', { name: /Inspect/ }).click();
    const inspector = page.locator('.diagram-inspector__svg');
    await expect(inspector.locator('[data-layout=full]')).toBeVisible();
    await expect(inspector.locator('[data-layout=preview], image')).toHaveCount(0);
    await expect(inspector).toHaveAttribute('viewBox', `0 0 960 ${evidence[project].height}`);
    await expect(inspector).toHaveAccessibleName(evidence[project].original);
    expect(await hasLocalPaint(inspector, '-inspector')).toBe(true);
    if (project !== 'life-os') {
      await expect(inspector.locator('[data-layout=full] [data-hnode]').first()).toBeVisible();
      const edges = inspector.locator('[data-layout=full] [data-edge]');
      expect(await edges.count()).toBeGreaterThan(0);
      expect(
        await edges.evaluateAll((nodes) =>
          nodes.every(
            (node) =>
              getComputedStyle(node).display !== 'none' &&
              (node as SVGGeometryElement).getTotalLength() > 0,
          ),
        ),
      ).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(inspector).toHaveCount(0);
  }
});

test('compact signal thumbnails contain correctly scaled, non-overlapping legible labels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/?view=cards');
  await page.evaluate(() => document.fonts.ready);
  for (const project of projects) {
    const svg = page.locator(`#project-${project} .project-visual__root svg`).first();
    await checkCardPreview(svg, project);
    const readable = await svg.locator('[data-layout=preview] image').evaluate(async (node) => {
      // External SVG illustrations render in an isolated document. Recreate that
      // geometry in a temporary isolated shadow root, not the site's CSS.
      const image = node as unknown as SVGImageElement;
      const width = image.getBoundingClientRect().width;
      const height = image.getBoundingClientRect().height;
      const response = await fetch(image.href.baseVal);
      if (!response.ok) return false;
      const parsed = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
      const source = document.importNode(parsed.documentElement, true) as unknown as SVGSVGElement;
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none';
      const mount = host.attachShadow({ mode: 'closed' });
      source.setAttribute('width', String(width));
      source.setAttribute('height', String(height));
      mount.append(source);
      document.body.append(host);
      try {
        const viewport = source.getBoundingClientRect();
        const labels = [...source.querySelectorAll('text')].map((label) => ({
          box: label.getBoundingClientRect(),
          size: parseFloat(getComputedStyle(label).fontSize) * Math.abs(label.getScreenCTM()!.a),
        }));
        return (
          labels.length >= 2 &&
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
      } finally {
        host.remove();
      }
    });
    expect(readable, `${project} native preview labels`).toBe(true);
  }
});

test('signal cases retain their original diagrams and real product captures with simulated provenance', async ({
  page,
}) => {
  for (const project of projects) {
    await page.goto(`/work/${project}/`);
    const original = page.locator(`#project-visual-case-${project} svg`);
    await expect(original).toBeVisible();
    await expect(original).toHaveAccessibleName(evidence[project].original);
    await expect(original).toHaveAttribute('viewBox', `0 0 960 ${evidence[project].height}`);
    await expect(original.locator('[data-layout=preview], image')).toHaveCount(0);
    const capture = evidence[project].capture;
    if (!capture) continue;
    const disclosure = page.locator('details[data-original-capture]');
    await expect(disclosure).toHaveCount(1);
    await disclosure.getByText('View original capture', { exact: true }).click();
    const image = disclosure.locator(`img[src="${capture}"]`);
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('data-preview-date', '2026-12-27');
    await expect(image).toHaveAccessibleName(
      project === 'chronos-dsp'
        ? /Native Chronos-DSP v3\.2\.0 L-corridor workbench.*transmitter, receiver and simulated rays/
        : /Actual received-signal plot under Carrier Offset Stress.*green QPSK and amber 16-QAM/,
    );
    await expect(disclosure.locator('figcaption')).toContainText(evidence[project].captureCaption!);
    expect(
      await image.evaluate(async (image) => {
        const img = image as HTMLImageElement;
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }),
    ).toEqual([960, evidence[project].height]);
  }
});
