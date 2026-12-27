import { expect, test } from '@playwright/test';

test('domain counts and actions remain fully visible around the measured tablet toolbar breakpoint', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [390, 640, 641, 680, 700, 728, 740, 768, 900]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/work/?view=index');
    await page.evaluate(() => document.fonts.ready);
    const result = await page.locator('[data-work-toolbar]').evaluate((toolbar) => {
      const bounds = toolbar.getBoundingClientRect();
      const filters = toolbar.querySelector('.work-toolbar__filters')!.getBoundingClientRect();
      const tabs = [...toolbar.querySelectorAll<HTMLButtonElement>('[data-work-filter]')].map(
        (tab) => {
          const r = tab.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height >= 44 &&
            r.left >= filters.left - 0.5 &&
            r.right <= filters.right + 0.5 &&
            r.top >= bounds.top &&
            r.bottom <= bounds.bottom
          );
        },
      );
      const actions = [
        ...toolbar.querySelectorAll<HTMLElement>(
          '[data-view-btn], [data-work-toolbar] [data-open-cmd]',
        ),
      ].map((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.left >= bounds.left &&
          r.right <= bounds.right &&
          r.top >= bounds.top &&
          r.bottom <= bounds.bottom
        );
      });
      const active = toolbar.querySelector<HTMLElement>('[data-work-filter][aria-pressed="true"]')!;
      return {
        tabs,
        actions,
        page: document.documentElement.scrollWidth,
        stacked:
          toolbar.querySelector('.work-toolbar__right')!.getBoundingClientRect().top >=
          filters.bottom - 0.5,
        activeColor: getComputedStyle(active).color,
        activeBackground: getComputedStyle(active).backgroundColor,
      };
    });
    expect(result.tabs, String(width)).toEqual([true, true, true, true]);
    expect(result.actions.every(Boolean), String(width)).toBe(true);
    expect(result.page, String(width)).toBeLessThanOrEqual(width + 1);
    if (result.stacked) {
      expect(result.activeColor).toBe('rgb(251, 249, 239)');
      expect(result.activeBackground).toBe('rgb(36, 68, 196)');
    }

    if (width === 641 || width === 740) {
      const vlsi = page.getByRole('button', { name: 'VLSI / ARCH 5', exact: true });
      await vlsi.focus();
      await page.keyboard.press('Enter');
      await expect(vlsi).toBeFocused();
      await expect(vlsi).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.work-item__row:visible')).toHaveCount(5);
    }
  }
});

test('text enlargement uses two complete toolbar rows rather than hiding count filters', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto('/work/?view=index');
  await page.addStyleTag({ content: 'html { font-size:150% !important; }' });
  const geometry = await page.locator('.work-toolbar__filters').evaluate((element) => {
    const group = element.getBoundingClientRect();
    return [...element.querySelectorAll<HTMLButtonElement>('[data-work-filter]')].map((tab) => {
      const r = tab.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.left >= group.left - 0.5 &&
        r.right <= group.right + 0.5 &&
        r.top >= group.top - 0.5 &&
        r.bottom <= group.bottom + 0.5
      );
    });
  });
  expect(geometry).toEqual([true, true, true, true]);
  await expect(page.getByRole('button', { name: 'SYSTEMS 4', exact: true })).toBeVisible();
});

test('tablet index uses available width, keeps the credit arrow with its word, and native links', async ({
  page,
}) => {
  for (const width of [768, 900, 1024, 1152]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/work/?view=index');
    const first = page.locator('#entry-hpc-boost .work-item__row');
    expect((await first.boundingBox())!.height).toBeLessThanOrEqual(90);
    const credits = await page.locator('.work-index__credit:visible').evaluateAll((elements) =>
      elements.map((el) => {
        const arrow = el.querySelector('span')!.getBoundingClientRect();
        const text = el.firstChild!;
        const match = text.textContent!.trim().match(/\S+$/)!;
        const range = document.createRange();
        const start = text.textContent!.lastIndexOf(match[0]);
        range.setStart(text, start);
        range.setEnd(text, start + match[0].length);
        return Math.abs(range.getBoundingClientRect().top - arrow.top) <= 2;
      }),
    );
    expect(credits.every(Boolean), String(width)).toBe(true);
    await expect(page.locator('#entry-cmos-standard-cells .work-item__row')).toHaveAttribute(
      'href',
      /\/work\/cmos-standard-cells\//,
    );
  }
});

test('tablet specimen keeps title and context aligned, with readable real art and three-column specs', async ({
  page,
}) => {
  for (const width of [641, 768, 900, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/work/?view=cards');
    const card = page.locator('#project-hpc-boost');
    const g = await card.evaluate((element) => {
      const r = (s: string) => element.querySelector(s)!.getBoundingClientRect();
      return {
        title: r('h3').top,
        summary: r('.project-card__summary').top,
        art: r('.project-card__stage').width,
        specs: getComputedStyle(
          element.querySelector('.project-card__spec-strip')!,
        ).gridTemplateColumns.split(' ').length,
      };
    });
    if (width < 1000) expect(Math.abs(g.title - g.summary)).toBeLessThanOrEqual(6);
    expect(g.summary).toBeLessThan(664);
    expect(g.art).toBeGreaterThanOrEqual(550);
    expect(g.specs).toBe(3);
    await expect(card.getByRole('button', { name: /Inspect HPC-Boost/ })).toBeVisible();
  }
});
