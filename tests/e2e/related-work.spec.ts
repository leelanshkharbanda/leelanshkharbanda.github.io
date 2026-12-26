import { expect, test } from '@playwright/test';

test('direct last-in-domain cases offer a grounded related link and an all-projects escape', async ({
  page,
}) => {
  await page.goto('/work/riscv-simulator/');
  const nav = page.getByRole('navigation', { name: 'Related work' });
  await expect(nav).toContainText('RELATED WORK · P-08');
  await expect(nav).toContainText('state/input transition coverage');
  const related = nav.locator('[data-related-project]');
  await expect(related).toHaveAttribute('href', '/work/fsm-encoding/');
  await expect(nav.getByRole('link', { name: /Browse all projects/ })).toHaveAttribute(
    'href',
    '/work/',
  );
  await related.click();
  await expect(page).toHaveURL(/\/work\/fsm-encoding\/$/);
  await expect(page.getByRole('link', { name: 'Back to work' })).toHaveAttribute('href', '/work/');
  await page.getByRole('link', { name: /Browse all projects/ }).click();
  await expect(page).toHaveURL(/\/work\/$/);
  await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
});

test('related case retains filtered Work view, then goes back to the actual new project row', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/?category=vlsi&view=index');
  await page.locator('#entry-moe-memory-wall .work-item__row').click();
  const related = page.locator('[data-related-project]');
  await expect(related).toHaveAttribute('href', '/work/hpc-boost/?category=vlsi&view=index');
  await related.click();
  await expect(page).toHaveURL(/\/work\/hpc-boost\/\?category=vlsi&view=index$/);
  const back = page.getByRole('link', { name: 'Back to work' });
  await expect(back).toHaveAttribute('href', '/work/?category=vlsi&view=index&at=hpc-boost');
  await back.click();
  await expect(page).toHaveURL(/\/work\/\?category=vlsi&view=index&at=hpc-boost$/);
  await expect(page.locator('#entry-hpc-boost .work-item__row')).toBeFocused();
  await expect(page.locator('#entry-hpc-boost .work-item__row')).toBeInViewport();
  await expect(page.locator('.work-item__row:visible')).toHaveCount(5);
});

test('related detour preserves the actual résumé parent row even when the detour is not on résumé', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/speaker-verification/?from=resume');
  await expect(page.getByRole('link', { name: 'Back to résumé' })).toHaveAttribute(
    'href',
    '/resume/#resume-project-speaker-verification',
  );
  const related = page.locator('[data-related-project]');
  await expect(related).toHaveAttribute(
    'href',
    '/work/modulation-studio/?from=resume&at=speaker-verification',
  );
  await related.click();
  await expect(page).toHaveURL(/\/work\/modulation-studio\/\?from=resume&at=speaker-verification$/);
  const back = page.getByRole('link', { name: 'Back to résumé' });
  await expect(back).toHaveAttribute('href', '/resume/#resume-project-speaker-verification');
  await back.click();
  await expect(page).toHaveURL(/\/resume\/#resume-project-speaker-verification$/);
  await expect(page.locator('#resume-project-speaker-verification')).toBeInViewport();
  await expect(page.locator('#resume-project-modulation-studio')).toHaveCount(0);
  await page.goto('/work/modulation-studio/?from=resume');
  await expect(page.getByRole('link', { name: 'Back to work' })).toHaveAttribute('href', '/work/');
});

test('Home bench detour retains the actual original evidence row in both return controls', async ({
  page,
}) => {
  await page.goto('/work/cmos-standard-cells/?from=home&at=cmos-standard-cells');
  await expect(page.locator('[data-work-return]')).toHaveAttribute(
    'href',
    '/#bench-cmos-standard-cells',
  );
  await expect(page.locator('[data-proof-return]')).toHaveAttribute(
    'href',
    '/#bench-cmos-standard-cells',
  );
  const related = page.locator('[data-related-project]');
  await expect(related).toHaveAttribute(
    'href',
    '/work/fsm-encoding/?from=home&at=cmos-standard-cells',
  );
  await related.click();
  await expect(page.locator('[data-proof-return]')).toHaveAttribute(
    'href',
    '/#bench-cmos-standard-cells',
  );
  await page.locator('[data-proof-return]').click();
  await expect(page).toHaveURL(/\/#bench-cmos-standard-cells$/);
  await expect(page.locator('#bench-cmos-standard-cells')).toBeInViewport();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('related navigation works natively, including last-in-domain case', async ({ page }) => {
    await page.goto('/work/tasveer/');
    const related = page.locator('[data-related-project]');
    await expect(related).toHaveAttribute('href', '/work/kladde/');
    await related.click();
    await expect(page).toHaveURL(/\/work\/kladde\/$/);
    await page.getByRole('link', { name: 'Back to work' }).click();
    await expect(page).toHaveURL(/\/work\/$/);
  });
});
