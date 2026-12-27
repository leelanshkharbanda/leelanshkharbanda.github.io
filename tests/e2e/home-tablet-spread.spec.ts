import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('a tablet cover presents the complete chip, quick actions and first real result together', async ({
  page,
}) => {
  for (const [width, height] of [
    [768, 1024],
    [900, 768],
    [960, 900],
  ]) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const geometry = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const copy = rect('.hero-copy');
      const chip = rect('.blue-chip-bench');
      const assembly = rect('.chip-assembly');
      const actions = rect('.hero-actions');
      const proof = rect('#opening-note');
      const selected = rect('#selected-work');
      const actionYs = Array.from(
        document.querySelectorAll('.atlas-discovery__actions a:first-child'),
        (link) => link.getBoundingClientRect().top,
      );
      const specimens = Array.from(
        document.querySelectorAll('.sheet-specimens .specimen'),
        (article) => article.getBoundingClientRect(),
      );
      return {
        sameCoverRow: Math.abs(copy.top - chip.top) < 2 && chip.left >= copy.right,
        chipVisible: assembly.top >= 0 && assembly.bottom <= innerHeight,
        actionsVisible: actions.bottom <= innerHeight,
        proofVisible: proof.bottom <= innerHeight,
        selectedStartsInView: selected.top < innerHeight,
        alignedActionRail: Math.max(...actionYs) - Math.min(...actionYs) < 3,
        specimenColumns:
          specimens.length === 3 &&
          specimens.every((r) => Math.abs(r.top - specimens[0]!.top) < 2 && r.width >= 200),
        noHorizontalOverflow: document.documentElement.scrollWidth === innerWidth,
      };
    });
    expect(geometry, `tablet composition at ${width}×${height}`).toEqual({
      sameCoverRow: true,
      chipVisible: true,
      actionsVisible: true,
      proofVisible: true,
      selectedStartsInView: true,
      alignedActionRail: true,
      specimenColumns: true,
      noHorizontalOverflow: true,
    });
  }
  await page.setViewportSize({ width: 900, height: 768 });
  await page.locator('#opening-note').click();
  await expect(page).toHaveURL(/#course-evidence$/);
  await page.locator('[data-proof-return]').click();
  await expect(page).toHaveURL(/#opening-note$/);
  await expect(page.locator('#opening-note')).toBeFocused();
  await page.getByRole('link', { name: 'channel sketch', exact: true }).click();
  await expect(page).toHaveURL(/#channel-sketch$/);
  await page.getByRole('button', { name: 'Destructive Null' }).click();
  await expect(page.locator('[data-toy-gain]')).toContainText('-15.4');
});
