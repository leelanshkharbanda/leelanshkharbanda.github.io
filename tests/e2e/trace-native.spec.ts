import { expect, test } from '@playwright/test';

test('native trace reconnects after a real case navigation with the same shared finding', async ({
  page,
}) => {
  await page.goto('/work/chronos-dsp/');
  const inspector = page.locator('.trace-inspector__root');
  await inspector.scrollIntoViewIfNeeded();
  const cfo = page.getByRole('button', { name: 'CFO Drift' });
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await cfo.click();
  await next.click();
  await expect(inspector).toHaveAttribute('data-stage', 'receiver');
  const finding = page.url();
  await page.locator('[data-related-project]').click();
  await expect(inspector).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(finding);
  await inspector.scrollIntoViewIfNeeded();
  await expect(inspector).toHaveAttribute('data-stage', 'receiver');
  await expect(cfo).toHaveAttribute('aria-pressed', 'true');
  await next.click();
  await expect(inspector).toHaveAttribute('data-stage', 'output');
  await expect(next).toBeDisabled();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(inspector).toHaveAttribute('data-stage', 'source');
});
