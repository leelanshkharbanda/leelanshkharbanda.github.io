import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

const slugs = ['tasveer', 'university-erp'] as const;

async function checkCompact(figure: Locator, slug: (typeof slugs)[number]) {
  const image = figure.getByRole('img');
  await image.scrollIntoViewIfNeeded();
  await expect(image).toHaveAttribute('src', `/exhibits/${slug}.svg`);
  await expect(image).toHaveAccessibleName(
    slug === 'tasveer'
      ? /film contact strip.*crew-credit leaf.*abstract frames rather than event photographs/
      : /Admin, instructor and student.*separate auth_db and erp_db/,
  );
  await expect(figure.locator('figcaption')).toContainText(
    slug === 'tasveer' ? 'illustrated editorial archive' : 'separate auth and ERP schemas',
  );
  expect(
    await image.evaluate(async (element) => {
      const img = element as HTMLImageElement;
      await img.decode();
      const bounds = img.getBoundingClientRect();
      const figure = img.closest('figure')!.getBoundingClientRect();
      return {
        natural: [img.naturalWidth, img.naturalHeight],
        proportions: Math.abs(bounds.width / bounds.height - 960 / 460) < 0.02,
        entire:
          bounds.left >= figure.left - 1 &&
          bounds.right <= figure.right + 1 &&
          bounds.top >= figure.top - 1 &&
          bounds.bottom <= figure.bottom + 1,
      };
    }),
  ).toEqual({ natural: [960, 460], proportions: true, entire: true });
  await expect(figure.getByRole('link')).toHaveCount(0);
  await expect(figure.getByRole('button')).toHaveCount(0);
}

// The case artwork is an authored source map, not a live app screenshot.
// Preserve its text, credit, geometry and real direct source links.
test('archive case exhibits present documented structures within ordinary phone and desktop bounds', async ({
  page,
}) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const slug of slugs) {
      await page.goto(`/work/${slug}/`);
      await page.evaluate(() => document.fonts.ready);
      const figure = page.locator(`[data-archive-exhibit="${slug}"][data-archive-variant="hero"]`);
      await expect(figure).toBeVisible();
      const image = figure.getByRole('img');
      await expect(image).toBeVisible();
      await expect(figure.locator('figcaption')).toContainText('not a');
      const dimensions = await image.evaluate((svg) => {
        const rect = svg.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          clipped: [...svg.querySelectorAll('text')]
            .filter((text) => {
              const box = text.getBoundingClientRect();
              return (
                box.left < rect.left - 1 ||
                box.right > rect.right + 1 ||
                box.top < rect.top - 1 ||
                box.bottom > rect.bottom + 1
              );
            })
            .map((text) => text.textContent),
        };
      });
      expect(dimensions).toEqual({ overflow: 0, clipped: [] });
      if (slug === 'tasveer') {
        await expect(image).toHaveAccessibleName(/six named event essays.*The Crew/);
        await expect(figure).toContainText('Annual Fest ’26');
        await expect(figure).toContainText('Campus Quiet');
        await expect(
          page.getByRole('link', { name: /Live editorial site/ }).first(),
        ).toHaveAttribute('href', 'https://leelanshkharbanda.github.io/tasveer/');
      } else {
        await expect(image).toHaveAccessibleName(/Admin user creation touches both schemas/);
        await expect(figure).toContainText('auth_db');
        await expect(figure).toContainText('erp_db');
        await expect(figure).toContainText('ADMIN USER CREATION USES BOTH SCHEMAS');
        await expect(page.getByRole('link', { name: /Setup guide/ }).first()).toHaveAttribute(
          'href',
          'https://github.com/leelanshkharbanda/AP_Project/blob/master/univ-erp/docs/SETUP.md',
        );
      }
    }
  }
});

test('archive evidence appears in Cards and the optional index leaf without changing native destinations', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?category=systems&view=cards');
  for (const slug of slugs) {
    const card = page.locator(`#project-${slug}`);
    const figure = card.locator(`.illustrated-exhibit[data-project-exhibit="${slug}"]`);
    await expect(figure).toBeVisible();
    await checkCompact(figure, slug);
    await expect(card.locator('h3 a')).toHaveAttribute(
      'href',
      `/work/${slug}/?category=systems&view=cards`,
    );
  }
  await page.locator('[data-work-filter=all]').click();
  const risc = page.locator('#project-riscv-simulator');
  await expect(risc.locator('[data-diagram=instruction-trace]')).toBeVisible();
  await expect(risc.locator('[data-diagram-inspect]')).toHaveCount(0);
  await expect(risc.locator('h3 a')).toHaveAttribute('href', '/work/riscv-simulator/?view=cards');
  await page.locator('[data-work-filter=systems]').click();
  await page.locator('[data-view-btn=index]').click();
  for (const slug of slugs) {
    const row = page.locator(`#entry-${slug} .work-item__row`);
    await row.focus();
    const leaf = page.locator(`[data-work-leaf][data-leaf-project="${slug}"]`);
    const figure = leaf.locator(`.illustrated-exhibit[data-project-exhibit="${slug}"]`);
    await expect(figure).toBeVisible();
    await checkCompact(figure, slug);
    await expect(row).toBeFocused();
    await expect(row).toHaveAttribute('href', `/work/${slug}/?category=systems&view=index`);
  }
  const audit = await new AxeBuilder({ page }).analyze();
  expect(
    audit.violations.filter((violation) =>
      ['serious', 'critical'].includes(violation.impact ?? ''),
    ),
  ).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-work-leaf]')).toBeHidden();
  await page.locator('[data-view-btn=cards]').click();
  for (const slug of slugs) {
    await checkCompact(page.locator(`#project-${slug} [data-project-exhibit="${slug}"]`), slug);
  }
});

test('no-script archive routes retain direct evidence and no misleading interactive controls', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL! + '/work/');
    await expect(page.locator('[data-work-leaf]')).toBeHidden();
    for (const slug of slugs) {
      await page.locator(`#entry-${slug} .work-item__row`).click();
      await expect(page).toHaveURL(new RegExp(`/work/${slug}/$`));
      const figure = page.locator(`[data-archive-exhibit="${slug}"][data-archive-variant="hero"]`);
      await expect(figure).toBeVisible();
      await expect(figure.getByRole('button')).toHaveCount(0);
      await expect(figure.getByRole('link')).toHaveCount(0);
      await page.goto(baseURL! + '/work/');
    }
  } finally {
    await context.close();
  }
});

test('Tasveer case preserves the original local public menu capture and attribution', async ({
  page,
}) => {
  await page.goto('/work/tasveer/');
  const capture = page.locator('details[data-original-capture]');
  await expect(capture).toHaveCount(1);
  await capture.getByText('View original capture', { exact: true }).click();
  const image = capture.locator('img');
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('src', '/tasveer-menu-preview.webp');
  await expect(image).toHaveAttribute(
    'data-preview-source',
    'https://leelanshkharbanda.github.io/tasveer/',
  );
  await expect(image).toHaveAttribute('data-preview-date', '2026-12-27');
  await expect(image).toHaveAccessibleName(/Tasveer.*(?:Roll|Crew)/i);
  expect(
    await image.evaluate(async (node) => {
      const img = node as HTMLImageElement;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }),
  ).toEqual([520, 185]);
  await expect(capture.locator('figcaption')).toContainText('public menu crop');
});
