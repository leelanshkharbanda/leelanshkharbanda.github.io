import { expect, test } from '@playwright/test';

// The diagram instrument lights the connectors of the node under the pointer, and
// the nodes they reach, then clears when the pointer leaves the figure.
test.describe('diagram instrument', () => {
  for (const slug of ['chronos-dsp', 'life-os', 'modulation-studio']) {
    test(`${slug} lights dependencies on pointer over a node`, async ({ page }) => {
      await page.goto(`/work/${slug}/`);
      const root = page.locator('.project-visual__root').first();
      await expect(root).toBeVisible();

      const node = root.locator('[data-node]').first();
      const nodeKey = await node.getAttribute('data-node');
      expect(nodeKey).toBeTruthy();

      await node.hover();
      await expect(root).toHaveAttribute('data-instrument', '');

      const litConnectors = root.locator('[data-connector].is-lit');
      const totalConnectors = root.locator('[data-connector]');
      expect(await litConnectors.count()).toBeGreaterThan(0);
      expect(await litConnectors.count()).toBeLessThanOrEqual(await totalConnectors.count());

      const litConnectorKeys = await totalConnectors.evaluateAll((elements) =>
        elements
          .filter((element) => element.classList.contains('is-lit'))
          .map(
            (element) => `${element.getAttribute('data-from')}→${element.getAttribute('data-to')}`,
          ),
      );
      expect(litConnectorKeys.length).toBeGreaterThan(0);
      for (const key of litConnectorKeys) {
        expect(key.includes(nodeKey ?? '')).toBe(true);
      }

      await page.mouse.move(0, 0);
      await expect(root).not.toHaveAttribute('data-instrument', '');
      await expect(root.locator('.is-lit')).toHaveCount(0);
    });
  }

  test('reduced motion keeps the highlights without the pulse', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/work/chronos-dsp/');
    const root = page.locator('.project-visual__root').first();
    const node = root.locator('[data-node]').first();
    await node.hover();
    await expect(root).toHaveAttribute('data-instrument', '');
    const connector = root.locator('[data-connector].is-lit').first();
    await expect(connector).toHaveCSS('animation-name', 'none');
    await expect(connector).toHaveCSS('opacity', '1');
  });
});
