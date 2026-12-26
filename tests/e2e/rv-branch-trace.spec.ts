import { expect, test } from '@playwright/test';

for (const width of [320, 390, 1440]) {
  test(
    'recorded branch paths are readable and keyboard-selectable at ' + width + 'px',
    async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 664 : 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/work/riscv-simulator/');
      const primary = page.locator('.case-primary-action a');
      await expect(primary).toHaveAttribute('href', '#riscv-branch-trace');
      await primary.click();
      await expect(page).toHaveURL(/#riscv-branch-trace$/);
      const panel = page.locator('#riscv-branch-trace');
      const zero = panel.locator('input[value="0"]');
      const one = panel.locator('input[value="1"]');
      const zeroResult = panel.locator('[data-rv-result="0"]');
      const oneResult = panel.locator('[data-rv-result="1"]');
      await zero.check();
      await expect(zeroResult).toContainText('PC 0x04 → 0x0C');
      await expect(zeroResult).toContainText('Final x6 = 0 · x7 = 1');
      await expect(panel.locator('[data-rv-pc="8"] [data-rv-state="0"]')).toContainText('Skipped');
      await expect(zeroResult).toBeInViewport();
      await expect(oneResult).toBeHidden();
      await zero.focus();
      await page.keyboard.press('ArrowRight');
      await expect(one).toBeChecked();
      await expect(oneResult).toContainText('PC 0x04 → 0x08');
      await expect(oneResult).toContainText('Final x6 = 7 · x7 = 8');
      await expect(panel.locator('[data-rv-pc="8"] [data-rv-state="1"]')).toContainText('x6 = 7');
      await expect(zeroResult).toBeHidden();
      const table = panel.getByRole('table');
      expect(await table.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await expect(
        panel.locator('a[href*="292f7250a2f23ae9c04adc42462039ed3b7642df"]'),
      ).toBeAttached();
      await expect(page.locator('#riscv-encoding .project-visual__root')).toBeHidden();
      await page.locator('#riscv-encoding summary').click();
      await expect(page.locator('#riscv-encoding .project-visual__root')).toBeVisible();
    },
  );
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('select the real alternative and reveal the full encoding diagram without hydration', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto('/work/riscv-simulator/');
    await page.locator('.case-primary-action a').click();
    const panel = page.locator('#riscv-branch-trace');
    await panel.locator('input[value="1"]').check();
    await expect(panel.locator('[data-rv-result="1"]')).toContainText('Final x6 = 7 · x7 = 8');
    await expect(panel.locator('[data-rv-result="0"]')).toBeHidden();
    await page.locator('#riscv-encoding summary').click();
    await expect(page.locator('#riscv-encoding .project-visual__root')).toBeVisible();
  });
});
