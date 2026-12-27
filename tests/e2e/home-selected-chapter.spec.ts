import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });
test('the Home work and lab folios preserve even inner rails, compact action rows and source facts at real widths', async ({
  page,
}) => {
  for (const width of [320, 390, 641, 680, 720, 760, 761, 768, 900, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const cards = page.locator('[data-atlas-specimen]');
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText('0.889 F1');
    await expect(cards.first()).toContainText('Earlier held-out · 45 binaries');
    await expect(cards.nth(1)).toContainText('1.27×');
    await expect(cards.nth(1)).toContainText('vs LRU (sim)');
    await expect(cards.nth(2)).toContainText('v3.2.0');
    const geometry = await page.locator('#selected-work').evaluate((section) => {
      const items = [...section.querySelectorAll('.atlas-discovery__cell')];
      const labs = [...section.querySelectorAll('.sheet-leaf .specimen')];
      const padding = (element: Element) => {
        const s = getComputedStyle(element);
        return [parseFloat(s.paddingInlineStart), parseFloat(s.paddingInlineEnd)];
      };
      const checks = items.map((card) => {
        const own = card.getBoundingClientRect();
        const action = [...card.querySelectorAll('.atlas-discovery__actions a')].map((a) =>
          a.getBoundingClientRect(),
        );
        const title = card.querySelector('.atlas-specimen-title')!.getBoundingClientRect();
        const value = card.querySelector('.atlas-discovery__metric')!.getBoundingClientRect();
        return {
          padded:
            padding(card).every((x) => x > 0) &&
            Math.abs(padding(card)[0]! - padding(card)[1]!) < 0.2,
          linkHeight: Math.min(title.height, ...action.map((a) => a.height)),
          sameActionRow: Math.abs(action[0]!.top - action[1]!.top) < 1,
          actionTop: action[0]!.top,
          contained: [title, value, ...action].every(
            (r) => r.left >= own.left - 1 && r.right <= own.right + 1,
          ),
          top: own.top,
        };
      });
      const labChecks = labs.map((el) => {
        const question = el.querySelector('.specimen-question')!;
        const arrow = question.querySelector('.specimen-arrow')!;
        const walker = document.createTreeWalker(question, NodeFilter.SHOW_TEXT);
        const textNodes: Text[] = [];
        while (walker.nextNode()) {
          const node = walker.currentNode as Text;
          if (!arrow.contains(node) && node.textContent?.trim()) textNodes.push(node);
        }
        const last = textNodes.at(-1)!;
        const lastVisible = last.textContent!.trimEnd().length;
        const range = document.createRange();
        range.setStart(last, lastVisible - 1);
        range.setEnd(last, lastVisible);
        const word = range.getBoundingClientRect();
        const glyph = arrow.getBoundingClientRect();
        return {
          padding: padding(el),
          borderStart: getComputedStyle(el).borderInlineStartWidth,
          sameLine: Math.min(word.bottom, glyph.bottom) - Math.max(word.top, glyph.top) > 0,
        };
      });
      return { checks, labChecks, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    expect(geometry.overflow, `${width} overflow`).toBe(0);
    for (const card of geometry.checks) {
      expect(card.padded && card.sameActionRow && card.contained, `${width} card rail`).toBe(true);
      expect(card.linkHeight).toBeGreaterThanOrEqual(44);
    }
    for (const lab of geometry.labChecks) {
      expect(
        Math.abs(lab.padding[0]! - lab.padding[1]!),
        `${width} balanced lab inset`,
      ).toBeLessThan(0.2);
      expect(lab.sameLine, `${width} question arrow`).toBe(true);
      if (width <= 760) expect(lab.borderStart).toBe('0px');
    }
    if (width > 760) {
      expect(
        Math.max(...geometry.checks.map((x) => x.actionTop)) -
          Math.min(...geometry.checks.map((x) => x.actionTop)),
        `${width} aligned action row`,
      ).toBeLessThan(3);
    }
    await expect(page.locator('#kladde-release img')).toHaveAttribute('src', '/kladde.png');
  }
});
