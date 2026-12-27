import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';

const releaseUrl = 'https://github.com/leelanshkharbanda/kladde/releases';

for (const [name, route] of [['case', '/work/kladde/']] as const) {
  test(`Kladde authentic ${name} shows both complete images and a real release action`, async ({
    page,
  }) => {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    const exhibit = page.locator('[data-kladde-visual]:visible');
    await expect(exhibit).toHaveCount(1);
    await expect(exhibit.getByRole('img')).toHaveCount(2);
    await expect(exhibit.getByRole('button')).toHaveCount(0);
    await expect(exhibit.locator('figcaption')).toContainText('Launcher artwork + companion');
    const release = exhibit.getByRole('link', { name: /Release artifacts/ });
    await expect(release).toHaveAttribute('href', releaseUrl);
    await expect(release).toHaveAttribute('target', '_blank');

    for (const width of [320, 390, 768, 1440, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      await exhibit.scrollIntoViewIfNeeded();
      const geometry = await exhibit.evaluate(async (figure) => {
        const images = [...figure.querySelectorAll('img')];
        await Promise.all(images.map((img) => img.decode()));
        const bounds = figure.getBoundingClientRect();
        const anchor = figure.querySelector('a')!.getBoundingClientRect();
        return {
          assets: images.map((img) => {
            const rect = img.getBoundingClientRect();
            const css = getComputedStyle(img);
            return {
              path: img.getAttribute('src'),
              natural: [img.naturalWidth, img.naturalHeight],
              square: Math.abs(rect.width - rect.height) < 0.1,
              entire:
                rect.left >= bounds.left - 1 &&
                rect.right <= bounds.right + 1 &&
                rect.top >= bounds.top - 1 &&
                rect.bottom <= bounds.bottom + 1,
              undistorted: css.objectFit === 'contain' && css.borderRadius === '0px',
            };
          }),
          linkFits:
            anchor.left >= bounds.left - 1 &&
            anchor.right <= bounds.right + 1 &&
            anchor.height >= 43.9,
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(geometry, name + ' at ' + width + 'px').toEqual({
        assets: [
          {
            path: '/kladde-pocket-press.webp',
            natural: [512, 512],
            square: true,
            entire: true,
            undistorted: true,
          },
          {
            path: '/kladde-bop.webp',
            natural: [320, 320],
            square: true,
            entire: true,
            undistorted: true,
          },
        ],
        linkFits: true,
        overflow: 0,
      });
    }
    await release.focus();
    await expect(release).toBeFocused();
  });
}

test('the original Kladde artwork is byte-exact and served locally', async ({ request }) => {
  for (const [path, sha] of [
    ['/kladde.png', '7968afe2847fe66414dadb89172a9adeb4944ef71dd2acccc62445424417f322'],
    [
      '/kladde-pocket-press.webp',
      '156a152ba8086c53e77a1de733f1e37f7db8d9d2376c1146923998d495319f89',
    ],
    ['/kladde-bop.webp', '2e2182cf4e0ae289c4e3962099befa17d513707c193a38b7139a6e2323ffa7d4'],
  ]) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    expect(
      createHash('sha256')
        .update(await response.body())
        .digest('hex'),
    ).toBe(sha);
  }
});

test('the original Kladde icon and separate companion remain accessible without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 900 },
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + '/work/kladde/');
    const exhibit = page.locator('[data-kladde-visual]');
    await expect(exhibit.getByRole('img', { name: /Original Kladde Pocket Press/ })).toBeVisible();
    await expect(exhibit.getByRole('img', { name: /Bop, Kladde/ })).toBeVisible();
    await expect(exhibit.getByRole('link', { name: /Release artifacts/ })).toHaveAttribute(
      'href',
      releaseUrl,
    );
    await expect(exhibit.getByRole('button')).toHaveCount(0);
    await expect(exhibit.locator('figcaption')).toContainText('Android 17');
  } finally {
    await context.close();
  }
});

async function checkIllustratedKladde(figure: import('@playwright/test').Locator) {
  const art = figure.getByRole('img');
  await expect(art).toBeVisible();
  await expect(art).toHaveAttribute('src', '/exhibits/kladde.svg');
  await expect(art).toHaveAccessibleName(
    /Original full violet Pocket Press app icon beside Bop.*blue plush companion.*black beret.*ivory eyes/,
  );
  await expect(figure.locator('figcaption')).toContainText(
    'Pocket Press + Bop · local-first encrypted records',
  );
  expect(
    await art.evaluate(async (node) => {
      const image = node as HTMLImageElement;
      await image.decode();
      const bounds = image.getBoundingClientRect();
      const parent = image.closest('figure')!.getBoundingClientRect();
      return {
        dimensions: [image.naturalWidth, image.naturalHeight],
        proportions: Math.abs(bounds.width / bounds.height - 960 / 460) < 0.02,
        fits:
          bounds.left >= parent.left - 1 &&
          bounds.right <= parent.right + 1 &&
          bounds.top >= parent.top - 1 &&
          bounds.bottom <= parent.bottom + 1,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    }),
  ).toEqual({ dimensions: [960, 460], proportions: true, fits: true, overflow: 0 });
}

test('the gallery plate embeds both original uncropped Kladde artworks without distortion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/exhibits/kladde.svg');
  const assets = [
    {
      key: 'pocket-press',
      sha: '156a152ba8086c53e77a1de733f1e37f7db8d9d2376c1146923998d495319f89',
      dimensions: [512, 512],
    },
    {
      key: 'bop',
      sha: '2e2182cf4e0ae289c4e3962099befa17d513707c193a38b7139a6e2323ffa7d4',
      dimensions: [320, 320],
    },
  ];
  await expect(page.locator('svg image[data-source-art]')).toHaveCount(2);
  for (const asset of assets) {
    const original = page.locator(`image[data-source-art="${asset.key}"]`);
    const href = await original.getAttribute('href');
    expect(href).toMatch(/^data:image\/webp;base64,/);
    expect(
      createHash('sha256')
        .update(Buffer.from(href!.split(',')[1]!, 'base64'))
        .digest('hex'),
    ).toBe(asset.sha);
    expect(
      await original.evaluate(async (node) => {
        const svgImage = node as unknown as SVGImageElement;
        const root = svgImage.ownerSVGElement!.getBoundingClientRect();
        const rect = svgImage.getBoundingClientRect();
        const source = new Image();
        source.src = svgImage.href.baseVal;
        await source.decode();
        return {
          dimensions: [source.naturalWidth, source.naturalHeight],
          square: Math.abs(svgImage.width.baseVal.value - svgImage.height.baseVal.value) < 0.01,
          entire:
            rect.left >= root.left - 1 &&
            rect.right <= root.right + 1 &&
            rect.top >= root.top - 1 &&
            rect.bottom <= root.bottom + 1,
          contain:
            svgImage.preserveAspectRatio.baseVal.meetOrSlice ===
              SVGPreserveAspectRatio.SVG_MEETORSLICE_MEET &&
            svgImage.preserveAspectRatio.baseVal.align !==
              SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_NONE,
          unclipped: !svgImage.closest('[clip-path], [mask]'),
        };
      }),
    ).toEqual({
      dimensions: asset.dimensions,
      square: true,
      entire: true,
      contain: true,
      unclipped: true,
    });
  }
});

test('Kladde Work card shows the complete authored illustration and real case destination at ordinary widths', async ({
  page,
}) => {
  await page.goto('/work/?category=systems&view=cards');
  const card = page.locator('#project-kladde');
  const illustration = card.locator('[data-project-exhibit=kladde]');
  await expect(card.locator('[data-kladde-visual]')).toHaveCount(0);
  await expect(card.locator('h3 a')).toHaveAttribute(
    'href',
    '/work/kladde/?category=systems&view=cards',
  );
  for (const width of [320, 390, 768, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await illustration.scrollIntoViewIfNeeded();
    await checkIllustratedKladde(illustration);
    await expect(illustration.getByRole('button')).toHaveCount(0);
    await expect(illustration.getByRole('link')).toHaveCount(0);
  }
});

test('the desktop Work reading leaf uses the same complete illustrative Pocket Press plate', async ({
  page,
}) => {
  await page.goto('/work/?category=systems&view=index');
  const leaf = page.locator('[data-work-leaf]');
  for (const width of [1180, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(leaf).toBeVisible();
    const row = page.locator('#entry-kladde .work-item__row');
    await row.focus();
    await expect(leaf).toHaveAttribute('data-leaf-project', 'kladde');
    await checkIllustratedKladde(leaf.locator('[data-project-exhibit=kladde]'));
    await expect(row).toBeFocused();
  }
});
