import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';

const cases = [
  {
    slug: 'cmos-standard-cells',
    category: 'vlsi',
    values: ['43.7 ps', '45.2 ps', '1.08 V · 125 °C'],
  },
  {
    slug: 'fsm-encoding',
    category: 'vlsi',
    values: ['63 generic cells', '84 generic cells', '3 vs 5 state flops', 'Generic synthesis'],
  },
  {
    slug: 'speaker-verification',
    category: 'dsp',
    values: ['3.06%', '42.63%', 'Synthetic noise on probes only'],
  },
] as const;

async function checkEvidence(plate: Locator, item: (typeof cases)[number]) {
  await expect(plate).toBeVisible();
  for (const value of item.values) await expect(plate).toContainText(value);
  if (item.slug === 'fsm-encoding') {
    const lanes = plate.locator('.work-state-lane');
    await expect(lanes.first().locator('.work-state-tiles i')).toHaveCount(3);
    await expect(lanes.last().locator('.work-state-tiles i')).toHaveCount(5);
  }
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
      const specimen = card.locator('.course-specimen--card');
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
    await checkEvidence(leaf.locator('.course-specimen--leaf'), item);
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
