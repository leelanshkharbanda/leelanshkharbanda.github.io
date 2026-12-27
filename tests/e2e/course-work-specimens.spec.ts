import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

const cases = [
  {
    slug: 'cmos-standard-cells',
    category: 'vlsi',
    alt: ['43.7 ps', '45.2 ps', 'after extraction', '0–60 ps'],
    caption: ['slow-corner simulation', '1.08 V', '125 °C'],
  },
  {
    slug: 'fsm-encoding',
    category: 'vlsi',
    alt: [
      'Same five-state controller',
      'three Gray state flip-flops',
      'five one-hot state flip-flops',
    ],
    caption: ['3 Gray vs 5 one-hot state flops', '63 vs 84 generic cells'],
  },
  {
    slug: 'speaker-verification',
    category: 'dsp',
    alt: ['3.06%', '42.63%', '0 dB SNR', 'synthetic probe noise'],
    caption: ['development EER', 'synthetic probe noise'],
  },
] as const;

async function checkEvidence(plate: Locator, item: (typeof cases)[number]) {
  await expect(plate).toBeVisible();
  await expect(plate).toHaveAttribute('data-project-exhibit', item.slug);
  const art = plate.locator('img');
  await expect(art).toHaveAttribute('src', `/exhibits/${item.slug}.svg`);
  await expect(art).toHaveAttribute('width', '960');
  await expect(art).toHaveAttribute('height', '460');
  const alt = (await art.getAttribute('alt'))!;
  for (const value of item.alt) expect(alt).toContain(value);
  await expect(art).toHaveAccessibleName(alt);
  for (const value of item.caption) await expect(plate.locator('figcaption')).toContainText(value);
  await art.scrollIntoViewIfNeeded();
  expect(
    await art.evaluate(async (element: HTMLImageElement) => {
      const response = await fetch(element.src);
      const xml = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
      const image = new Image();
      image.src = element.src;
      await image.decode();
      return {
        loaded: response.ok && image.naturalWidth > 0 && image.naturalHeight > 0,
        viewBox: xml.documentElement.getAttribute('viewBox'),
      };
    }),
  ).toEqual({ loaded: true, viewBox: '0 0 960 460' });
  await expect(plate.getByRole('link')).toHaveCount(0);
  await expect(plate.getByRole('button')).toHaveCount(0);
}

test('Work Cards show compact authentic coursework results and keep contextual case navigation', async ({
  page,
}) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/work/?view=cards');
    await page.evaluate(() => document.fonts.ready);
    for (const item of cases) {
      await page.locator(`[data-work-filter="${item.category}"]`).click();
      const card = page.locator(`#project-${item.slug}`);
      const specimen = card.locator('.illustrated-exhibit');
      await checkEvidence(specimen, item);
      expect(
        await specimen.evaluate((element) => ({
          scroll: element.scrollWidth,
          client: element.clientWidth,
        })),
      ).toEqual({
        scroll: await specimen.evaluate((element) => element.clientWidth),
        client: await specimen.evaluate((element) => element.clientWidth),
      });
      await expect(card.locator('h3 a')).toHaveAttribute(
        'href',
        `/work/${item.slug}/?category=${item.category}&view=cards`,
      );
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
});

test('Work optional leaf follows native keyboard selection and preserves each result’s purpose and return', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=index');
  for (const item of cases) {
    await page.locator(`[data-work-filter="${item.category}"]`).click();
    const row = page.locator(`#entry-${item.slug} .work-item__row`);
    await row.focus();
    const leaf = page.locator(`[data-work-leaf][data-leaf-project="${item.slug}"]`);
    await checkEvidence(leaf.locator('.illustrated-exhibit'), item);
    await expect(row).toBeFocused();
    await expect(row).toHaveAttribute(
      'href',
      `/work/${item.slug}/?category=${item.category}&view=index`,
    );
  }
  const axe = await new AxeBuilder({ page }).analyze();
  expect(
    axe.violations.filter((violation) => ['critical', 'serious'].includes(violation.impact ?? '')),
  ).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-work-leaf]')).toBeHidden();
  await expect(page.locator('.work-item__row:visible')).toHaveCount(3);
});

test('illustrated coursework previews retain their full, original case evidence', async ({
  page,
}) => {
  await page.goto('/work/cmos-standard-cells/#course-evidence');
  const inverter = page.getByRole('region', { name: '01 / Inverter' });
  await expect(inverter.locator('.extraction__readout strong').first()).toHaveText(/43.7\s*ps/);
  await expect(inverter.locator('.extraction__readout strong').last()).toHaveText(/45.2\s*ps/);
  await expect(page.locator('.extraction__condition')).toContainText('1.08 V / 125 °C');
  await expect(page.locator('.course-evidence__scope')).toContainText('not measured silicon');

  await page.goto('/work/fsm-encoding/#course-evidence');
  const lanes = page.locator('.encoding__row');
  await expect(lanes).toHaveCount(2);
  await expect(lanes.first().locator('.encoding__label span')).toHaveText('3 flip-flops');
  await expect(lanes.last().locator('.encoding__label span')).toHaveText('5 flip-flops');
  await expect(lanes.first().locator('.encoding__total')).toHaveText('63 cells');
  await expect(lanes.last().locator('.encoding__total')).toHaveText('84 cells');
  await expect(lanes.first().locator('.encoding__tile--filled')).toHaveCount(9);
  await expect(lanes.last().locator('.encoding__tile--filled')).toHaveCount(12);
  await expect(page.locator('.course-evidence__scope')).toContainText('generic synthesis');

  await page.goto('/work/speaker-verification/#course-evidence');
  await expect(page.locator('.noise__headline')).toHaveText(/3.06\s*%/);
  await expect(page.locator('.noise__compact-row').last().locator('strong')).toHaveText('42.63%');
  await expect(page.locator('.course-evidence__caption')).toContainText(
    'Synthetic noise is added to the probe only',
  );
});
