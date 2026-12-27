import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('playground opens with a personal intro, chip companion, and three linked project specimens', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Leelansh');
  await expect(page.locator('[data-chip-companion]')).toBeVisible();
  const chronos = page.getByRole('link', { name: 'Read about Chronos-DSP' });
  await expect(chronos).toBeVisible();
  await expect(chronos).toHaveAttribute('href', '/work/chronos-dsp/?from=home&at=channel-sketch');
  await expect(page.locator('[data-atlas-specimen]')).toHaveCount(3);
});

test('Work sheets stay level while the sticker and title respond to hover, focus, and motion settings', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/work/?view=cards');
  await page.evaluate(() => document.fonts.ready);
  const card = page.locator('#project-moe-memory-wall');
  const sticker = card.locator('.project-card__sticker-slot');
  const title = card.locator('h3 a');
  const stickerAngle = () =>
    sticker.evaluate((element) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
    });
  const titleInkScale = () =>
    card
      .locator('h3')
      .evaluate(
        (element) => new DOMMatrixReadOnly(getComputedStyle(element, '::after').transform).a,
      );

  await card.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const rest = await card.boundingBox();
  expect(rest).not.toBeNull();
  const expectStationary = async () => {
    const current = await card.boundingBox();
    expect(current).not.toBeNull();
    for (const dimension of ['x', 'y', 'width', 'height'] as const) {
      expect(current![dimension]).toBeCloseTo(rest![dimension], 2);
    }
  };
  await expect(card).toHaveCSS('transform', 'none');
  await expect.poll(async () => Math.abs((await stickerAngle()) + 7)).toBeLessThan(0.15);
  await expect.poll(titleInkScale).toBeCloseTo(0, 2);

  await card.hover();
  await expect.poll(async () => Math.abs((await stickerAngle()) - 5)).toBeLessThan(0.15);
  await expect.poll(titleInkScale).toBeCloseTo(1, 2);
  await expect(card).toHaveCSS('transform', 'none');
  await expectStationary();

  await page.mouse.move(0, 0);
  await expect.poll(async () => Math.abs((await stickerAngle()) + 7)).toBeLessThan(0.15);
  await expect.poll(titleInkScale).toBeCloseTo(0, 2);
  await expectStationary();

  await title.focus();
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('text-decoration-line', 'underline');
  await expect.poll(async () => Math.abs((await stickerAngle()) - 5)).toBeLessThan(0.15);
  await expect.poll(titleInkScale).toBeCloseTo(1, 2);
  await expect(card).toHaveCSS('transform', 'none');
  await expectStationary();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(card).toHaveCSS('transform', 'none');
  await expect(sticker).toHaveCSS('transform', 'none');
  await expect(sticker).toHaveCSS('transition-duration', '0s');
  await expect.poll(titleInkScale).toBeCloseTo(1, 2);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await title.focus();
  await expect(title).toBeFocused();
  await expect(card).toHaveCSS('transform', 'none');
  await expect(sticker).toHaveCSS('transform', 'none');
  await expect(sticker).toHaveCSS('transition-duration', '0s');
  await expect.poll(titleInkScale).toBeCloseTo(1, 2);
  const reduced = await card.boundingBox();
  expect(reduced).not.toBeNull();
  expect(reduced!.width).toBeCloseTo(rest!.width, 2);
  expect(reduced!.height).toBeCloseTo(rest!.height, 2);
});

test('project card spec strips stay contained at 320px and 200% text', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/work/?view=cards');
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const card = page.locator('#project-chronos-dsp');
    const strip = card.locator('.project-card__spec-strip');
    await expect(strip).toBeVisible();
    expect(
      await strip.evaluate((el) => {
        const cardRect = el.closest('.project-card')!.getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        return rect.left >= cardRect.left - 1 && rect.right <= cardRect.right + 1;
      }),
    ).toBe(true);
  }
});

test('keyed Atlas mark has a subtle pointer detent and immediate focus', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  const link = page.locator('.identity-link');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  const mark = link.locator('.blue-identity-mark');
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await expect(link).toHaveAccessibleName(/Leelansh Kharbanda.*Home/);
  await expect(mark).toHaveCSS('transform', 'none');
  await link.hover();
  await expect(mark).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -1)');
  await page.mouse.move(0, 0);
  await expect(mark).toHaveCSS('transform', 'none');

  await skip.focus();
  await page.keyboard.press(tabKey);
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline-width', '3px');
  await expect(mark).toHaveCSS('transform', 'none');
  await link.evaluate((element) => element.blur());

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await link.hover();
  await expect(mark).toHaveCSS('transform', 'none');
  await expect(mark).toHaveCSS('transition-duration', '0s');
  await skip.focus();
  await page.keyboard.press(tabKey);
  await expect(link).toBeFocused();
  await expect(mark).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await link.hover();
  await expect(mark).toHaveCSS('transform', 'none');
  await link.evaluate((element) => element.blur());
  await skip.focus();
  await page.keyboard.press(tabKey);
  await expect(link).toBeFocused();
  await expect(mark).toHaveCSS('transform', 'none');
});

test('Atlas masthead, direct mobile navigation, and command console work via keyboard', async ({
  page,
}, testInfo) => {
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const route of ['/', '/work/']) {
    await page.goto(route);
    const nav = page.locator('.atlas-desktop-nav');
    const home = nav.getByRole('link', { name: 'Home', exact: true });
    const active = nav.locator('[aria-current="page"]');
    await expect(active).toHaveAttribute('href', route);
    await expect(active).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const mark = await active.evaluate((element) => {
      const style = getComputedStyle(element, '::after');
      return { color: style.backgroundColor, transform: style.transform };
    });
    expect(mark.transform).toBe('matrix(1, 0, 0, 1, 0, 0)');
    expect(mark.color).toBe(route === '/' ? 'rgb(225, 255, 117)' : 'rgb(36, 68, 196)');
    await expect(page.locator('.atlas-header')).toHaveCSS(
      'background-color',
      route === '/' ? 'rgb(36, 68, 196)' : 'rgb(251, 249, 239)',
    );
    await expect(page.locator('.cmd-trigger')).toHaveAccessibleName('Find projects and commands');
    await page.getByRole('link', { name: 'Skip to content' }).focus();
    for (let step = 0; step < 2; step += 1) await page.keyboard.press(tabKey);
    await expect(home).toBeFocused();
    await expect(home).toHaveCSS('outline-width', '3px');
  }
  await page.locator('.cmd-trigger[data-open-cmd]').click();
  const cmdDialog = page.locator('#cmd-console');
  await expect(cmdDialog).toBeVisible();
  await expect(page.locator('#cmd-console-input')).toBeFocused();
  await page.locator('#cmd-console-input').fill('chronos-dsp');
  await expect(page.locator('[data-cmd-list] li:not([hidden])')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(cmdDialog).toBeHidden();
  await page.setViewportSize({ width: 390, height: 664 });
  for (const route of ['/', '/work/']) {
    await page.goto(route);
    const direct = page.locator('.atlas-mobile-direct');
    await expect(direct.getByRole('link', { name: 'Work' })).toBeVisible();
    await expect(direct.getByRole('link', { name: 'Résumé' })).toBeVisible();
    if (route === '/work/')
      await expect(direct.getByRole('link', { name: 'Work' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    const summary = page.locator('.mobile-nav summary');
    const about = page.locator('.mobile-nav a[href="/about/"]');
    await summary.click();
    await page.mouse.move(0, 0);
    await expect(about).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await about.hover();
    await expect(about).toHaveCSS('background-color', 'rgb(234, 240, 255)');
    await page.mouse.move(0, 0);
    await summary.focus();
    await page.keyboard.press(tabKey);
    await expect(about).toBeFocused();
    await expect(about).toHaveCSS('background-color', 'rgb(234, 240, 255)');
    await expect(about).toHaveCSS('outline-width', '3px');
    await page.keyboard.press('Escape');
    await expect(summary).toBeFocused();
    await summary.click();
    await page.locator('.atlas-menu-search').click();
    await expect(cmdDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cmdDialog).toBeHidden();
    await expect(summary).toBeFocused();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.atlas-nav-list a').first()).toHaveCSS('transition-duration', '0s');
  await expect(page.locator('.mobile-nav a').first()).toHaveCSS('transition-duration', '0s');
});

test('quiet and closing-instrument controls stay crisp and compact under focus', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=cards');
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  const quiet = page.locator('#project-chronos-dsp .quiet-link');
  const quietPrevious = page
    .locator('#project-chronos-dsp .project-card__actions .arrow-link')
    .first();
  await expect(quiet).toHaveCSS('color', 'rgb(92, 90, 80)');
  await quiet.hover();
  await expect(quiet).toHaveCSS('color', 'rgb(36, 68, 196)');
  await page.mouse.move(0, 0);
  await expect(quiet).toHaveCSS('color', 'rgb(92, 90, 80)');
  await quietPrevious.focus();
  await page.keyboard.press(tabKey);
  await expect(quiet).toBeFocused();
  await expect(quiet).toHaveCSS('color', 'rgb(36, 68, 196)');
  await expect(quiet).toHaveCSS('outline-width', '3px');

  const closing = page.locator('.closing-instrument');
  // The authored closing print may be larger than the old utility strip.
  // On desktop the entire contact/masthead composition must still fit one screen.
  const fitsDesktop = await closing.evaluate((el) => {
    const masthead = document.querySelector('.site-header')!.getBoundingClientRect().height;
    return el.getBoundingClientRect().height <= innerHeight - masthead;
  });
  expect(fitsDesktop).toBe(true);
  await expect(page.locator('[data-ist-clock]')).toContainText('IST');

  const matrixLink = page.locator('.closing-matrix__cell').first();
  const copyEmailBtn = page.getByRole('button', { name: 'Copy email' });
  await expect(matrixLink).toHaveCSS('color', 'rgb(251, 249, 239)');
  await matrixLink.scrollIntoViewIfNeeded();
  const initialRect = await matrixLink.boundingBox();
  expect(initialRect?.height).toBeGreaterThanOrEqual(44);
  await matrixLink.hover();
  await expect(matrixLink).toHaveCSS('color', 'rgb(225, 255, 117)');
  await expect(matrixLink).toHaveCSS('text-decoration-line', 'underline');
  expect(await matrixLink.boundingBox()).toEqual(initialRect);
  await page.mouse.move(0, 0);
  await expect(matrixLink).toHaveCSS('color', 'rgb(251, 249, 239)');
  await copyEmailBtn.focus();
  await page.keyboard.press(tabKey);
  await expect(matrixLink).toBeFocused();
  await expect(matrixLink).toHaveCSS('color', 'rgb(225, 255, 117)');
  await expect(matrixLink).toHaveCSS('text-decoration-line', 'underline');
  expect(await matrixLink.boundingBox()).toEqual(initialRect);
  await expect(matrixLink).toHaveCSS('outline-width', '3px');
  await expect(matrixLink).toHaveCSS('outline-color', 'rgb(225, 255, 117)');

  await expect(quiet).toHaveCSS('transition-duration', '0.16s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(quiet).toHaveCSS('transition-duration', '0s');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/work/?view=cards');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await expect(quiet).toHaveCSS('transition-duration', '0s');
});

test('project titles match hover color and underline on keyboard focus', async ({
  page,
}, testInfo) => {
  await page.goto('/work/?view=cards');
  const title = page.locator('#project-hpc-boost h3 a');
  const previous = page.locator('.work-toolbar__right [data-open-cmd]');
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await expect(title).toHaveCSS('color', 'rgb(24, 40, 68)');
  await expect(title).toHaveCSS('text-decoration-line', 'none');
  await title.hover();
  await expect(title).toHaveCSS('color', 'rgb(36, 68, 196)');
  await expect(title).toHaveCSS('text-decoration-line', 'underline');
  await page.mouse.move(0, 0);
  await expect(title).toHaveCSS('color', 'rgb(24, 40, 68)');
  await expect(title).toHaveCSS('text-decoration-line', 'none');
  await previous.focus();
  await page.keyboard.press(tabKey);
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('color', 'rgb(36, 68, 196)');
  await expect(title).toHaveCSS('text-decoration-line', 'underline');
  await expect(title).toHaveCSS('outline-width', '3px');
  await title.evaluate((element) => element.blur());
  await expect(title).toHaveCSS('color', 'rgb(24, 40, 68)');
  await expect(title).toHaveCSS('text-decoration-line', 'none');
  await expect(title).toHaveCSS('transition-duration', '0.16s');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await title.hover();
  await expect(title).toHaveCSS('color', 'rgb(36, 68, 196)');
  await expect(title).toHaveCSS('transition-duration', '0s');
  await page.mouse.move(0, 0);
  await expect(title).toHaveCSS('text-decoration-line', 'none');
  await previous.focus();
  await page.keyboard.press(tabKey);
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('color', 'rgb(36, 68, 196)');
  await expect(title).toHaveCSS('text-decoration-line', 'underline');
});

test('related case links share deeper cobalt and underlined hover/keyboard feedback', async ({
  page,
}, testInfo) => {
  await page.goto('/work/chronos-dsp/');
  const link = page.locator('[data-related-project]');
  const previous = page.locator('.case-body a').last();
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await expect(link).toHaveCSS('color', 'rgb(36, 68, 196)');
  await link.scrollIntoViewIfNeeded();
  const rest = await link.boundingBox();
  await link.hover();
  await expect(link).toHaveCSS('color', 'rgb(22, 48, 158)');
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
  expect(await link.boundingBox()).toEqual(rest);
  await page.mouse.move(0, 0);
  await expect(link).toHaveCSS('color', 'rgb(36, 68, 196)');
  await previous.focus();
  await page.keyboard.press(tabKey);
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('color', 'rgb(22, 48, 158)');
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
  expect(await link.boundingBox()).toEqual(rest);
  await expect(link).toHaveCSS('outline-width', '3px');
  await expect(link).toHaveCSS('outline-color', 'rgb(36, 68, 196)');
  await link.evaluate((element) => element.blur());
  await expect(link).toHaveCSS('color', 'rgb(36, 68, 196)');
  await expect(link).toHaveCSS('transition-duration', '0.16s');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await link.hover();
  await expect(link).toHaveCSS('color', 'rgb(22, 48, 158)');
  await expect(link).toHaveCSS('transition-duration', '0s');
  await page.mouse.move(0, 0);
  await previous.focus();
  await page.keyboard.press(tabKey);
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('color', 'rgb(22, 48, 158)');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/work/chronos-dsp/');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await expect(link).toHaveCSS('transition-duration', '0s');
});

test('Home proof trail links are visibly focused without moving the evidence', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  const first = page.locator('#atlas-entry-hpc-boost');
  const all = page.getByRole('link', { name: 'All projects (12)', exact: true }).first();
  await first.scrollIntoViewIfNeeded();
  const box = await first.boundingBox();
  await first.hover();
  await expect(first).toHaveCSS('text-decoration-line', 'underline');
  expect(await first.boundingBox()).toEqual(box);
  await page.mouse.move(0, 0);
  await all.focus();
  await page.keyboard.press(testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(first).toBeFocused();
  await expect(first).toHaveCSS('outline-width', '3px');
  expect(await first.boundingBox()).toEqual(box);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(first).toHaveCSS('transition-duration', '0s');
});

test('About reading-list links share a clear hover and keyboard treatment without movement', async ({
  page,
}, testInfo) => {
  await page.goto('/about/');
  const notes = page.getByRole('complementary', { name: 'A few things I’ve worked on' });
  const link = notes.getByRole('link').first();
  const title = link.locator('strong');
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  const shutter = page.locator('[data-snap-shutter]');
  await expect(notes.getByRole('link')).toHaveCount(3);
  await expect(link).toHaveAccessibleName(/P-01.*Team research.*HPC-Boost/);
  const focusThread = async () => {
    await page.locator('.cmd-trigger').focus();
    await page.keyboard.press(tabKey);
    await expect(
      page
        .getByRole('navigation', { name: 'Jump within About' })
        .getByRole('link', { name: 'Engineering notes' }),
    ).toBeFocused();
    await page.keyboard.press(tabKey);
    await expect(
      page
        .getByRole('navigation', { name: 'Jump within About' })
        .getByRole('link', { name: 'Tasveer' }),
    ).toBeFocused();
    await page.keyboard.press(tabKey);
    await expect(
      page
        .getByRole('navigation', { name: 'Jump within About' })
        .getByRole('link', { name: 'Résumé' }),
    ).toBeFocused();
    await page.keyboard.press(tabKey);
    await expect(shutter).toBeFocused();
    await page.keyboard.press(tabKey);
    await expect(link).toBeFocused();
  };
  const expectUnderline = async () => {
    await expect(title).toHaveCSS('text-decoration-line', 'underline');
    await expect(link).toHaveCSS('transform', 'none');
  };

  await expect(title).toHaveCSS('text-decoration-line', 'none');
  await link.hover();
  await expectUnderline();
  await page.mouse.move(0, 0);
  await expect(title).toHaveCSS('text-decoration-line', 'none');
  await focusThread();
  await expect(link).toHaveCSS('outline-width', '3px');
  await expectUnderline();
  await link.evaluate((element) => element.blur());
  await expect(title).toHaveCSS('text-decoration-line', 'none');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await link.hover();
  await expectUnderline();
  await expect(link).toHaveCSS('transition-duration', '0s');
  await page.mouse.move(0, 0);
  await focusThread();
  await expectUnderline();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/about/');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await focusThread();
  await expectUnderline();
});

test('about chip snapshot shutter cycles by keyboard and handles reduced motion and no-JS', async ({
  page,
  browser,
}) => {
  await page.goto('/about/');
  const snapshot = page.locator('[data-chip-snapshot]');
  const shutter = page.locator('[data-snap-shutter]');
  const frame = page.locator('[data-snap-frame]');
  const status = page.locator('[data-snap-status]');

  await expect(snapshot).toHaveAttribute('data-mood', 'curious');
  await expect(shutter).toBeVisible();
  await shutter.focus();
  await page.keyboard.press('Enter');
  await expect(snapshot).toHaveAttribute('data-mood', 'happy');
  await expect(frame).toHaveText('tasveer #02/05');
  await expect(status).toContainText('happy');

  await page.keyboard.press('Space');
  await expect(snapshot).toHaveAttribute('data-mood', 'wink');
  await expect(frame).toHaveText('tasveer #03/05');
  await expect(status).toContainText('wink');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/about/');
  await page.locator('[data-snap-shutter]').click();
  await expect(page.locator('[data-chip-snapshot]')).toHaveAttribute('data-mood', 'happy');
  await expect(page.locator('[data-chip-snapshot]')).not.toHaveClass(/is-developing/);

  const noJsCtx = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await noJsCtx.newPage();
  await noJsPage.goto('/about/');
  await expect(noJsPage.locator('[data-chip-snapshot]')).toBeVisible();
  await expect(noJsPage.locator('[data-snap-shutter]')).toBeHidden();
  await noJsCtx.close();
});

test('compact Work discovery opens a real policy comparison by keyboard and without JavaScript', async ({
  page,
  browser,
}) => {
  await page.goto('/work/');
  const discovery = page.locator('[data-work-discovery]');
  await discovery.scrollIntoViewIfNeeded();
  await expect(discovery).toBeInViewport();
  await discovery.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/work\/moe-memory-wall\/.*#prefetch-comparison$/);
  await page.locator('#prefetch-policy-lru').check();
  await expect(page.locator('#prefetch-policy-lru')).toBeChecked();

  const noJsCtx = await browser.newContext({ javaScriptEnabled: false });
  const noJsPage = await noJsCtx.newPage();
  await noJsPage.goto('/work/');
  await noJsPage.locator('[data-work-discovery]').click();
  await noJsPage.waitForURL(/\/work\/moe-memory-wall\/#prefetch-comparison$/);
  await noJsPage.locator('#prefetch-policy-lru').check();
  await expect(noJsPage.locator('#prefetch-policy-lru')).toBeChecked();
  await noJsCtx.close();
});

test('arrow links nudge on hover and keyboard focus', async ({ page }, testInfo) => {
  await page.goto('/work/?view=cards');
  const link = page.locator('#project-chronos-dsp .project-card__actions .arrow-link').first();
  const title = page.locator('#project-chronos-dsp h3 a');
  const arrow = link.locator('span').first();
  const inspect = page.getByRole('button', { name: 'Inspect Chronos-DSP diagram' });
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  // Diagram inspection is a real focusable action before the ordinary case link.
  const focusReadMore = async () => {
    await title.focus();
    await page.keyboard.press(tabKey);
    await expect(inspect).toBeFocused();
    await page.keyboard.press(tabKey);
    await expect(link).toBeFocused();
  };
  const translation = () =>
    arrow.evaluate((element) => {
      const transform = getComputedStyle(element).transform;
      return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).e;
    });

  await expect.poll(translation).toBe(0);
  await link.hover();
  await expect.poll(translation).toBeGreaterThan(3.5);
  await page.mouse.move(0, 0);
  await expect.poll(translation).toBe(0);

  await focusReadMore();
  await expect(link).toHaveCSS('outline-style', 'solid');
  await expect(link).toHaveCSS('outline-width', '3px');
  await expect.poll(translation).toBeGreaterThan(3.5);
  await link.evaluate((element) => element.blur());
  await expect.poll(translation).toBe(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await link.hover();
  await expect(arrow).toHaveCSS('transform', 'none');
  await focusReadMore();
  await expect(arrow).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await link.hover();
  await expect(arrow).toHaveCSS('transform', 'none');
  await focusReadMore();
  await expect(arrow).toHaveCSS('transform', 'none');
});

test('back links nudge their arrow on hover and keyboard focus', async ({ page }, testInfo) => {
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  {
    await page.goto('/work/chronos-dsp/');
    const link = page.locator('.back-link').first();
    const arrow = link.locator('.back-link__arrow');
    const translation = () =>
      arrow.evaluate((element) => {
        const transform = getComputedStyle(element).transform;
        return transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).e;
      });

    await expect.poll(translation).toBe(0);
    await link.hover();
    await expect.poll(translation).toBeLessThan(-2.5);
    await page.mouse.move(0, 0);
    await expect.poll(translation).toBe(0);
    await page.locator('.cmd-trigger').focus();
    await page.keyboard.press(tabKey);
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('outline-width', '3px');
    await expect.poll(translation).toBeLessThan(-2.5);
    await link.evaluate((element) => element.blur());
    await expect.poll(translation).toBe(0);
  }

  await page.goto('/work/chronos-dsp/');
  const link = page.locator('.back-link').first();
  const arrow = link.locator('.back-link__arrow');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await link.hover();
  await expect(arrow).toHaveCSS('transform', 'none');
  await page.locator('.cmd-trigger').focus();
  await page.keyboard.press(tabKey);
  await expect(link).toBeFocused();
  await expect(arrow).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await link.hover();
  await expect(arrow).toHaveCSS('transform', 'none');
  await link.evaluate((element) => element.blur());
  await page.locator('.cmd-trigger').focus();
  await page.keyboard.press(tabKey);
  await expect(link).toBeFocused();
  await expect(arrow).toHaveCSS('transform', 'none');

  // Résumé uses the persistent global navigation instead of a duplicate page Back link.
  await page.goto('/resume/');
  const work = page.locator('.atlas-nav-list').getByRole('link', { name: /^Work/ });
  await expect(work).toBeVisible();
  await work.focus();
  await expect(work).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/work\/$/);
});

test('mobile menu summary responds to pointer, keyboard and motion preference', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  const details = page.locator('.mobile-nav');
  const summary = details.locator('summary');
  await expect(summary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await summary.hover();
  await page.mouse.down();
  await expect(summary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect
    .poll(() => summary.evaluate((el) => getComputedStyle(el, '::after').transform))
    .toBe('matrix(1, 0, 0, 1, 0, 0)');
  await expect
    .poll(async () =>
      summary.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).f),
    )
    .toBeGreaterThan(0.5);
  await page.mouse.up();
  await expect(details).toHaveAttribute('open', '');
  await expect(summary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect
    .poll(() => summary.evaluate((el) => getComputedStyle(el, '::after').transform))
    .toBe('matrix(1, 0, 0, 1, 0, 0)');
  await summary.click();
  await expect(details).not.toHaveAttribute('open', '');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await page.keyboard.press('Enter');
  await expect(details).not.toHaveAttribute('open', '');
  await page.keyboard.press('Space');
  await expect(details).toHaveAttribute('open', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await summary.hover();
  await page.mouse.down();
  await expect(summary).toHaveCSS('transform', 'none');
  await page.mouse.up();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await summary.hover();
  await page.mouse.down();
  await expect(summary).toHaveCSS('transform', 'none');
  await page.mouse.up();
});

test('touch activation opens the mobile menu with visible state', async ({
  browser,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Touch activation uses Chromium CDP input events.');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/');
  const summary = page.locator('.mobile-nav summary');
  const box = await summary.boundingBox();
  expect(box).not.toBeNull();
  const client = await context.newCDPSession(page);
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x, y }],
  });
  await expect(summary).toBeVisible();
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect(page.locator('.mobile-nav')).toHaveAttribute('open', '');
  await expect(summary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect
    .poll(() => summary.evaluate((el) => getComputedStyle(el, '::after').transform))
    .toBe('matrix(1, 0, 0, 1, 0, 0)');
  await context.close();
});

test('primary pill settles into its shadow and presses flat', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('.button--primary[data-magnetic]');
  const press = () =>
    button.evaluate((element) =>
      getComputedStyle(element).getPropertyValue('--button-press').trim(),
    );
  const translation = () =>
    button.evaluate((element) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      return matrix.e;
    });

  await expect.poll(press).toBe('0px');
  await button.hover();
  await expect.poll(press).toBe('2px');
  await expect(button).toHaveCSS('background-color', 'rgb(234, 255, 156)');
  await expect
    .poll(() => button.evaluate((element) => getComputedStyle(element).boxShadow))
    .toContain('2px 2px 0px');

  const bounds = await button.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width - 10, bounds!.y + bounds!.height / 2);
  await expect.poll(translation).toBeGreaterThan(8);
  await page.mouse.down();
  await expect.poll(press).toBe('3px');
  await expect.poll(translation).toBeGreaterThan(9);
  await expect(button).toHaveCSS('box-shadow', 'rgb(22, 48, 158) 1px 1px 0px 0px');
  await expect(button).toHaveCSS('transition-duration', '0.07s');
  await page.mouse.up();
  await expect(page).toHaveURL(/\/#selected-work$/);
  await expect(page.getByRole('heading', { name: 'Selected work', exact: true })).toBeVisible();
  await button.evaluate((element) => element.blur());
  await page.mouse.move(0, 0);
  await expect.poll(press).toBe('0px');

  await page.goto('/');
  await page.keyboard.press('Tab');
  await button.focus();
  await expect(button).toBeFocused();
  await expect.poll(press).toBe('2px');
  await expect(button).toHaveCSS('outline-style', 'solid');
  await expect(button).toHaveCSS('outline-width', '3px');
  await expect(button).toHaveCSS('outline-offset', '4px');
});

test('secondary buttons match cobalt hover background on keyboard focus', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  const primary = page.locator('.button--primary[data-magnetic]');
  const secondary = page.locator('.button--secondary[data-magnetic]');
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await expect(secondary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(secondary).toHaveCSS('transition-property', 'transform, box-shadow');
  await secondary.hover();
  await expect(secondary).toHaveCSS(
    'transition-property',
    'transform, box-shadow, background-color',
  );
  await expect(secondary).toHaveCSS('background-color', 'rgb(52, 83, 206)');
  await page.mouse.move(0, 0);
  await expect(secondary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await primary.focus();
  await page.keyboard.press(tabKey);
  await expect(secondary).toBeFocused();
  await expect(secondary).toHaveCSS('background-color', 'rgb(52, 83, 206)');
  await expect(secondary).toHaveCSS('outline-width', '3px');
  await expect(secondary).toHaveCSS('transition-property', 'transform, box-shadow');
  await secondary.evaluate((element) => element.blur());
  await expect(secondary).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await secondary.hover();
  await expect(secondary).toHaveCSS('background-color', 'rgb(52, 83, 206)');
  await expect(secondary).toHaveCSS('transform', 'none');
  await expect(secondary).toHaveCSS('transition-duration', '0s');
  await primary.focus();
  await page.keyboard.press(tabKey);
  await expect(secondary).toBeFocused();
  await expect(secondary).toHaveCSS('background-color', 'rgb(52, 83, 206)');
  await expect(secondary).toHaveCSS('transform', 'none');
});

test('interactive control accents match on keyboard focus', async ({ page }, testInfo) => {
  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.goto('/');
  const reset = page.getByRole('button', { name: /Reset/ });
  await expect(reset).toHaveCSS('color', 'rgb(245, 247, 255)');
  await expect(reset).toHaveCSS('border-top-color', 'rgb(185, 201, 225)');
  await reset.hover();
  await expect(reset).toHaveCSS('color', 'rgb(223, 255, 104)');
  await expect(reset).toHaveCSS('border-top-color', 'rgb(223, 255, 104)');
  await page.mouse.move(0, 0);
  await expect(reset).toHaveCSS('color', 'rgb(245, 247, 255)');
  await page.locator('[data-toy-range-y="receiver"]').focus();
  await page.keyboard.press(tabKey);
  const pulse = page.getByRole('button', { name: 'Send pulse' });
  await expect(pulse).toBeFocused();
  await expect(pulse).toHaveCSS('color', 'rgb(223, 255, 104)');
  await expect(pulse).toHaveCSS('border-top-color', 'rgb(223, 255, 104)');
  await expect(pulse).toHaveCSS('outline-width', '3px');
  await page.keyboard.press(tabKey);
  await expect(reset).toBeFocused();
  await expect(reset).toHaveCSS('color', 'rgb(223, 255, 104)');
  await expect(reset).toHaveCSS('border-top-color', 'rgb(223, 255, 104)');
  await expect(reset).toHaveCSS('outline-width', '3px');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(reset).toHaveCSS('transition-duration', '0s');

  await page.goto('/work/chronos-dsp/');
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await next.scrollIntoViewIfNeeded();
  await expect(next).toBeEnabled();
  await expect(next).toHaveCSS('color', 'rgb(246, 248, 255)');
  await expect(next).toHaveCSS('border-top-color', 'rgb(172, 192, 221)');
  await next.hover();
  await expect(next).toHaveCSS('color', 'rgb(225, 255, 117)');
  await expect(next).toHaveCSS('border-top-color', 'rgb(225, 255, 117)');
  await page.mouse.move(0, 0);
  await expect(next).toHaveCSS('color', 'rgb(246, 248, 255)');
  await next.click();
  const previous = page.getByRole('button', { name: 'Previous', exact: true });
  await previous.focus();
  await page.keyboard.press(tabKey);
  if (testInfo.project.name === 'webkit') await next.focus();
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS('color', 'rgb(225, 255, 117)');
  await expect(next).toHaveCSS('border-top-color', 'rgb(225, 255, 117)');
  await expect(next).toHaveCSS('outline-width', '3px');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(next).toHaveCSS('transition-duration', '0s');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await expect(reset).toHaveCSS('transition-duration', '0s');
  await page.goto('/work/chronos-dsp/');
  await expect(next).toHaveCSS('transition-duration', '0s');
});

test('reduced motion keeps the primary pill detent static', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const button = page.locator('.button--primary[data-magnetic]');
  await button.hover();
  await expect(button).toHaveCSS('transform', 'none');
  await expect(button).toHaveCSS('transition-duration', '0s');

  await page.keyboard.press('Tab');
  await button.focus();
  await expect(button).toHaveCSS('outline-width', '3px');
  await expect(button).toHaveCSS('transform', 'none');
  await page.mouse.down();
  await expect(button).toHaveCSS('transform', 'none');
  await expect(button).toHaveCSS('transition-duration', '0s');
  await page.mouse.up();
});

test('signal toy supports keyboard movement and reversible motion', async ({ page }) => {
  await page.goto('/');
  const transmitterX = page.getByRole('slider', { name: 'Transmitter X' });
  await transmitterX.focus();
  await page.keyboard.press('ArrowRight');
  await expect(transmitterX).toHaveValue('114');

  const toggle = page.getByRole('button', { name: 'Reduce motion' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  // The closing signature holds its paper label; the state LED is the signal.
  await expect(toggle).toHaveCSS('color', 'rgb(251, 249, 239)');
  await expect(toggle).toHaveAttribute('data-reduced', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
  await page.mouse.move(0, 0);
  await expect(toggle).toHaveCSS('border-bottom-color', 'rgba(251, 249, 239, 0.36)');
  await expect(toggle.locator('.motion-toggle__led')).toHaveCSS(
    'background-color',
    'rgb(255, 133, 103)',
  );
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(toggle).toHaveAttribute('data-reduced', 'false');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
  await toggle.evaluate((element) => element.blur());
  await page.mouse.move(0, 0);
  await expect(toggle).toHaveCSS('color', 'rgb(251, 249, 239)');
  await expect(toggle.locator('.motion-toggle__led')).toHaveCSS(
    'background-color',
    'rgb(223, 255, 104)',
  );
});

test('signal toy exposes native 2D controls and keeps pointer handles separate', async ({
  page,
}) => {
  await page.goto('/');
  const transmitter = page.locator('[data-signal-handle="transmitter"]');
  const transmitterX = page.getByRole('slider', { name: 'Transmitter X' });
  const transmitterY = page.getByRole('slider', { name: 'Transmitter Y' });
  const receiverX = page.getByRole('slider', { name: 'Receiver X' });
  const receiverY = page.getByRole('slider', { name: 'Receiver Y' });
  const hitArea = transmitter.locator('.signal-toy__hit-area');
  const reset = page.getByRole('button', { name: /Reset/ });

  await expect(transmitter).toHaveAttribute('aria-hidden', 'true');
  await expect(transmitter).not.toHaveAttribute('role');
  await expect(transmitter).not.toHaveAttribute('tabindex');
  await expect(transmitterX).toHaveAttribute('min', '48');
  await expect(transmitterX).toHaveAttribute('max', '432');
  await expect(transmitterY).toHaveAttribute('min', '54');
  await expect(transmitterY).toHaveAttribute('max', '166');

  await transmitterX.focus();
  await page.keyboard.press('ArrowDown');
  await expect(transmitterX).toHaveValue('104');
  await transmitterY.focus();
  await page.keyboard.press('ArrowRight');
  await expect(transmitterY).toHaveValue('104');
  await transmitterY.focus();
  await page.keyboard.press('ArrowDown');
  await expect(transmitterY).toHaveValue('114');
  await expect(transmitter).toHaveAttribute('data-y', '114');
  await expect(transmitter).toHaveAttribute('transform', 'translate(104 114)');
  await page.keyboard.press('ArrowUp');
  await expect(transmitterY).toHaveValue('104');
  await transmitterX.focus();
  await page.keyboard.press('ArrowRight');
  await expect(transmitterX).toHaveValue('114');
  await expect(transmitter).toHaveAttribute('data-x', '114');
  await reset.click();
  await receiverY.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '54';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await receiverX.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '240';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await transmitterX.focus();
  await page.keyboard.press('Home');
  await expect(transmitterX).toHaveValue('48');
  await expect(transmitter).toHaveAttribute('data-y', '104');
  await page.keyboard.press('End');
  await expect(transmitterX).toHaveValue('432');
  await reset.click();
  await expect(transmitterX).toHaveValue('104');
  await expect(transmitterY).toHaveValue('104');

  await hitArea.scrollIntoViewIfNeeded();
  const box = await hitArea.boundingBox();
  expect(box).not.toBeNull();
  const grabX = box!.x + box!.width * 0.8;
  const grabY = box!.y + box!.height * 0.8;
  await page.mouse.move(grabX, grabY);
  await page.mouse.down();
  await expect(transmitter).toHaveAttribute('data-x', '104');
  await expect(transmitter).toHaveAttribute('data-y', '104');
  const localDelta = await page.locator('.signal-toy__svg').evaluate(
    (svg, delta) => {
      if (!(svg instanceof SVGSVGElement)) return { x: 0, y: 0 };
      const matrix = svg.getScreenCTM();
      if (!matrix) return { x: 0, y: 0 };
      const inverse = matrix.inverse();
      const start = svg.createSVGPoint();
      const end = svg.createSVGPoint();
      end.x = delta.x;
      end.y = delta.y;
      const localStart = start.matrixTransform(inverse);
      const localEnd = end.matrixTransform(inverse);
      return { x: localEnd.x - localStart.x, y: localEnd.y - localStart.y };
    },
    { x: 24, y: -16 },
  );
  await page.mouse.move(grabX + 24, grabY - 16, { steps: 6 });
  await page.mouse.up();
  await expect(transmitterX).toBeFocused();
  await expect(transmitter).toHaveAttribute('data-x', String(Math.round(104 + localDelta.x)));
  await expect(transmitter).toHaveAttribute('data-y', String(Math.round(104 + localDelta.y)));
  await expect(page.locator('[data-toy-direct]')).not.toHaveText('267 units');
  await expect(page.locator('[data-toy-echo]')).not.toHaveText('365 units');
  await expect(page.locator('[data-signal-bounce]')).not.toHaveAttribute('cx', '225.296');

  const yBeforeRange = await transmitter.getAttribute('data-y');
  await transmitterX.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '120';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(transmitterX).toHaveValue('120');
  await expect(transmitter).toHaveAttribute('data-y', yBeforeRange!);

  await transmitterY.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '150';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(transmitterY).toHaveValue('150');

  await reset.click();
  await transmitterY.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '82';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await transmitterX.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '370';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(transmitterX).toHaveValue('104');
  await transmitterX.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '226';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(transmitterX).toHaveValue('226');
  await transmitterX.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '227';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(transmitterX).toHaveValue('226');
  const separation = await page.locator('[data-signal-toy]').evaluate((element) => {
    const tx = element.querySelector('[data-signal-handle="transmitter"]')!;
    const rx = element.querySelector('[data-signal-handle="receiver"]')!;
    return Math.hypot(
      Number(tx.getAttribute('data-x')) - Number(rx.getAttribute('data-x')),
      Number(tx.getAttribute('data-y')) - Number(rx.getAttribute('data-y')),
    );
  });
  expect(separation).toBeGreaterThanOrEqual(144);
  await reset.click();
  await expect(transmitter).toHaveAttribute('transform', 'translate(104 104)');
});

test('channel sketch fader labels follow keyboard, preset and reset without a layout jump', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#channel-sketch');
  const toy = page.locator('[data-signal-toy]');
  const values = toy.locator('[data-control-value]');
  const rx = toy.getByRole('slider', { name: 'Receiver X' });
  await expect(values).toHaveText(['104', '104', '370', '82']);
  const baseline = await rx.boundingBox();
  await rx.focus();
  await rx.press('End');
  await expect(values.nth(2)).toHaveText('432');
  await expect(toy.locator('[data-signal-handle="receiver"]')).toHaveAttribute('data-x', '432');
  await toy.locator('[data-toy-preset="null"]').click();
  await expect(values).toHaveText(['76', '152', '404', '152']);
  await toy.getByRole('button', { name: /Reset/ }).click();
  await expect(values).toHaveText(['104', '104', '370', '82']);
  expect((await rx.boundingBox())?.width).toEqual(baseline?.width);
});

test('signal toy readouts tick after input and respect reduced motion', async ({ page }) => {
  await page.goto('/');
  const direct = page.locator('[data-toy-direct]');
  const echo = page.locator('[data-toy-echo]');
  const transmitterX = page.getByRole('slider', { name: 'Transmitter X' });
  const activeTicks = () =>
    direct.evaluate(
      (element) =>
        element
          .getAnimations()
          .filter(
            (animation) =>
              'animationName' in animation && animation.animationName === 'signal-readout-tick',
          ).length,
    );
  const nextFrame = () =>
    page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
  await expect(direct).not.toHaveClass(/is-ticking/);

  await transmitterX.scrollIntoViewIfNeeded();
  await transmitterX.focus();
  await page.keyboard.press('ArrowRight');
  await expect(direct).toHaveClass(/is-ticking/);
  await expect(direct).toHaveCSS('animation-name', 'signal-readout-tick');
  await expect(direct).toHaveCSS('animation-duration', '0.16s');
  await expect(echo).toHaveClass(/is-ticking/);
  await expect(direct).toHaveText('257 units');
  await expect(echo).toHaveText('358 units');
  await expect(page.locator('[data-signal-bounce]')).toHaveAttribute('cx', '230.736');
  await expect.poll(activeTicks).toBe(0);
  await expect(direct).not.toHaveClass(/is-ticking/);

  await page.keyboard.press('ArrowRight');
  await expect.poll(activeTicks).toBe(1);
  await expect.poll(activeTicks).toBe(0);

  await page.locator('[data-toy-range="transmitter"]').evaluate((element) => {
    const range = element as HTMLInputElement;
    range.value = '120';
    range.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(direct).toHaveClass(/is-ticking/);
  await expect(echo).toHaveClass(/is-ticking/);
  await expect.poll(activeTicks).toBe(0);

  await page.getByRole('button', { name: /Reset/ }).click();
  await expect(direct).toHaveText('267 units');
  await expect(direct).toHaveClass(/is-ticking/);
  await expect.poll(activeTicks).toBe(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await transmitterX.focus();
  await page.keyboard.press('ArrowRight');
  await nextFrame();
  await expect(direct).not.toHaveClass(/is-ticking/);
  await expect(direct).toHaveCSS('animation-name', 'none');
  await expect.poll(activeTicks).toBe(0);
  expect(
    Number.parseFloat(
      await direct.evaluate((element) => getComputedStyle(element).animationDuration),
    ),
  ).toBeLessThanOrEqual(0.001);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await transmitterX.focus();
  await page.keyboard.press('ArrowRight');
  await nextFrame();
  await expect(direct).not.toHaveClass(/is-ticking/);
  await expect(direct).toHaveCSS('animation-name', 'none');
  await expect.poll(activeTicks).toBe(0);
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await nextFrame();
  await expect(direct).not.toHaveClass(/is-ticking/);
  await expect(direct).toHaveCSS('animation-name', 'none');
});

test('signal toy sends a pulse through both paths and acknowledges the receiver', async ({
  page,
}) => {
  await page.goto('/');
  const toy = page.locator('[data-signal-toy]');
  const pulseButton = page.getByRole('button', { name: 'Send pulse' });
  const directPulse = page.locator('[data-signal-pulse="direct"]');
  const echoPulse = page.locator('[data-signal-pulse="echo"]');
  const directCore = directPulse.locator('.signal-toy__pulse-dot--core');
  const echoCore = echoPulse.locator('.signal-toy__pulse-dot--core');
  const status = page.locator('[data-toy-pulse-status]');
  const indicator = page.locator('[data-toy-pulse-indicator]');
  const receiver = page.locator('[data-signal-handle="receiver"]');

  await expect(pulseButton).toBeVisible();
  await expect(toy).toHaveAttribute('data-pulse', 'idle');
  await expect(indicator).toHaveText('READY');
  await pulseButton.focus();
  await page.keyboard.press('Enter');

  await expect(toy).toHaveAttribute('data-pulse', 'running');
  await expect(directPulse).toHaveClass(/is-active/);
  await expect(echoPulse).toHaveClass(/is-active/);
  await expect.poll(async () => Number(await directCore.getAttribute('cx'))).toBeGreaterThan(104);
  await expect.poll(async () => Number(await echoCore.getAttribute('cx'))).toBeGreaterThan(104);
  await expect(status).toContainText('Pulse sent. Direct 267 units, reflected 365 units.');
  await expect(indicator).toHaveText('REFLECTED / RX', { timeout: 3000 });
  await expect(status).toContainText('Reflected pulse received');
  await expect(toy).toHaveAttribute('data-pulse', 'received');
  await expect(toy).toHaveAttribute('data-pulse', 'complete');
  await expect(indicator).toHaveText('RX / BOTH');
  await expect(receiver).toHaveClass(/is-receiving/);
  await expect(directPulse).not.toHaveClass(/is-active/);
  await expect(echoPulse).not.toHaveClass(/is-active/);
  await expect(page.locator('[data-toy-direct]')).toHaveText('267 units');
  await expect(page.locator('[data-toy-echo]')).toHaveText('365 units');
});

test('signal toy cancels a pulse when the channel changes', async ({ page }) => {
  await page.goto('/');
  const toy = page.locator('[data-signal-toy]');
  const pulseButton = page.getByRole('button', { name: 'Send pulse' });
  const transmitterX = page.getByRole('slider', { name: 'Transmitter X' });

  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'running');
  await transmitterX.focus();
  await page.keyboard.press('ArrowRight');
  await expect(toy).toHaveAttribute('data-pulse', 'idle');
  await expect(page.locator('[data-signal-pulse="direct"]')).not.toHaveClass(/is-active/);
  await expect(page.locator('[data-signal-pulse="echo"]')).not.toHaveClass(/is-active/);
  await expect(page.locator('[data-toy-pulse-indicator]')).toHaveText('READY');

  await page.getByRole('button', { name: /Reset/ }).click();
  await expect(transmitterX).toHaveValue('104');
  await expect(page.locator('[data-toy-pulse-status]')).toHaveText('Channel reset.');
});

test('signal toy pulse respects OS and manual reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const toy = page.locator('[data-signal-toy]');
  const pulseButton = page.getByRole('button', { name: 'Send pulse' });
  const status = page.locator('[data-toy-pulse-status]');

  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'static');
  await expect(page.locator('[data-toy-pulse-indicator]')).toHaveText('PATH CHECK');
  await expect(status).toHaveText('Path check: direct 267 units, reflected 365 units.');
  await expect(page.locator('[data-signal-pulse="direct"]')).not.toHaveClass(/is-active/);
  await expect(page.locator('[data-signal-pulse="echo"]')).not.toHaveClass(/is-active/);
  await expect(page.locator('[data-signal-pulse="direct"]')).toHaveCSS('display', 'none');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'static');
  await expect(page.locator('[data-signal-pulse="direct"]')).toHaveCSS('display', 'none');

  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'running');
  await expect(page.locator('[data-signal-pulse="direct"]')).toHaveClass(/is-active/);
});

test('signal toy pulse responds to touch input', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/');
  const pulseButton = page.getByRole('button', { name: 'Send pulse' });
  await pulseButton.tap();
  await expect(page.locator('[data-signal-toy]')).toHaveAttribute('data-pulse', 'running');
  await expect(page.locator('[data-toy-pulse-status]')).toContainText('Reflected pulse received', {
    timeout: 3000,
  });
  await expect(page.locator('[data-signal-toy]')).toHaveAttribute('data-pulse', 'complete');
  await context.close();
});

test('signal toy pulse timing scales down for a short direct path', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-toy-range-y="receiver"]').evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '166';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-toy-range="receiver"]').evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '302';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('[data-toy-range="transmitter"]').evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) return;
    element.value = '432';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('[data-toy-direct]')).toHaveText('144 units');
  await page.getByRole('button', { name: 'Send pulse' }).click();
  await expect(page.locator('[data-toy-pulse-status]')).toContainText('Direct pulse received', {
    timeout: 900,
  });
  await page.getByRole('button', { name: /Reset/ }).click();
});

test('signal toy pulse cancels on resize and motion changes and restarts cleanly', async ({
  page,
}) => {
  await page.goto('/');
  const toy = page.locator('[data-signal-toy]');
  const pulseButton = page.getByRole('button', { name: 'Send pulse' });
  const status = page.locator('[data-toy-pulse-status]');

  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'running');
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(toy).toHaveAttribute('data-pulse', 'idle');
  await expect(status).toBeEmpty();

  await pulseButton.click();
  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'running');
  await expect(status).toContainText('Pulse sent.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(toy).toHaveAttribute('data-pulse', 'idle');
  await expect(status).toHaveText('Pulse stopped because motion is reduced.');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'running');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await expect(toy).toHaveAttribute('data-pulse', 'idle');
  await expect(status).toHaveText('Pulse stopped because motion is reduced.');
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await pulseButton.click();
  await expect(toy).toHaveAttribute('data-pulse', 'running');
});

test('signal toy controls keep touch targets and 200% text within bounds', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const toy = page.locator('[data-signal-toy]');
    await expect(page.getByRole('button', { name: 'Send pulse' })).toBeVisible();

    for (const handle of await toy.locator('.signal-toy__hit-area').all()) {
      const box = await handle.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    for (const name of ['transmitter', 'receiver']) {
      const handle = toy.locator(`[data-signal-handle="${name}"]`);
      const range = toy.locator(`[data-toy-range="${name}"]`);
      const otherName = name === 'transmitter' ? 'receiver' : 'transmitter';
      const otherRange = toy.locator(`[data-toy-range="${otherName}"]`);
      for (const key of ['Home', 'End']) {
        await otherRange.scrollIntoViewIfNeeded();
        await otherRange.focus();
        await page.keyboard.press(key === 'Home' ? 'End' : 'Home');
        await range.scrollIntoViewIfNeeded();
        await range.focus();
        await page.keyboard.press(key);
        await handle.scrollIntoViewIfNeeded();
        const clickableWidth = await handle.evaluate((element) => {
          const hitArea = element.querySelector('.signal-toy__hit-area');
          if (!(hitArea instanceof SVGCircleElement)) return 0;
          const bounds = hitArea.getBoundingClientRect();
          const y = bounds.top + bounds.height / 2;
          let width = 0;
          for (let x = bounds.left; x <= bounds.right; x += 1) {
            if (document.elementFromPoint(x, y)?.closest('[data-signal-handle]') === element) {
              width += 1;
            }
          }
          return width;
        });
        expect(clickableWidth, `${width}px ${name} ${key}`).toBeGreaterThanOrEqual(44);
      }
    }
    for (const range of await toy.locator('input[type="range"]').all()) {
      expect((await range.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    for (const button of await toy.locator('button').all()) {
      const dimensions = await button.evaluate((element) => ({
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        left: element.getBoundingClientRect().left,
        right: element.getBoundingClientRect().right,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
      const toyBox = await toy.boundingBox();
      expect(dimensions.left).toBeGreaterThanOrEqual(toyBox!.x - 1);
      expect(dimensions.right).toBeLessThanOrEqual(toyBox!.x + toyBox!.width + 1);
    }
    expect(await toy.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
      true,
    );
  }
});

test('touch input can scrub TraceInspector stages', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch scrubbing uses Chromium CDP input events.');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/work/chronos-dsp/');
  const scrubber = page.getByRole('slider', { name: 'Signal stage' });
  await scrubber.scrollIntoViewIfNeeded();
  await expect(scrubber).toBeEnabled();
  const box = await scrubber.boundingBox();
  expect(box).not.toBeNull();
  const client = await context.newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: box!.x + box!.width * 0.2, y: box!.y + box!.height / 2 }],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect.poll(async () => Number(await scrubber.inputValue())).toBeLessThanOrEqual(1);
  const value = Number(await scrubber.inputValue());
  expect(value).toBeLessThanOrEqual(1);
  await expect(page.locator('.trace-inspector__root')).toHaveAttribute(
    'data-stage',
    value === 0 ? 'source' : 'channel',
  );

  const startX = box!.x + box!.width * 0.5;
  const endX = box!.x + box!.width * 0.9;
  const y = box!.y + box!.height / 2;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: startX, y }],
  });
  for (let step = 1; step <= 6; step += 1) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ id: 1, x: startX + ((endX - startX) * step) / 6, y }],
    });
  }
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await expect.poll(async () => Number(await scrubber.inputValue())).toBeGreaterThan(value);
  const nextValue = Number(await scrubber.inputValue());
  const stages = ['source', 'channel', 'receiver', 'output'];
  await expect(page.locator('.trace-inspector__root')).toHaveAttribute(
    'data-stage',
    stages[nextValue]!,
  );
  await expect(page.locator('.trace-inspector__readout-heading')).toContainText(
    ['Source', 'Channel', 'Receiver', 'Output'][nextValue]!,
  );
  await expect(page.locator('.trace-inspector__status')).toContainText(
    `Stage ${nextValue + 1} of 4`,
  );
  await context.close();
});

test('touch drag keeps the toy, range, and reset in sync', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Touch drag uses Chromium CDP input events.');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/');
  const handle = page.locator('[data-signal-handle="transmitter"]');
  const transmitterX = page.getByRole('slider', { name: 'Transmitter X' });
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  expect(box).not.toBeNull();
  const client = await context.newCDPSession(page);
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x, y }],
  });
  for (let step = 1; step <= 6; step += 1) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ id: 1, x: x + step * 10, y }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const moved = Number(await handle.getAttribute('data-x'));
  expect(moved).toBeGreaterThan(104);
  await expect(transmitterX).toHaveValue(String(moved));

  const movedY = Number(await handle.getAttribute('data-y'));
  const movedBox = await handle.locator('.signal-toy__hit-area').boundingBox();
  expect(movedBox).not.toBeNull();
  const movedCenterX = movedBox!.x + movedBox!.width / 2;
  const movedCenterY = movedBox!.y + movedBox!.height / 2;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: movedCenterX, y: movedCenterY }],
  });
  for (let step = 1; step <= 6; step += 1) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ id: 1, x: movedCenterX, y: movedCenterY - step * 5 }],
    });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(Number(await handle.getAttribute('data-y'))).toBeLessThan(movedY);

  await page.getByRole('button', { name: /Reset/ }).click();
  await expect(transmitterX).toHaveValue('104');
  await expect(handle).toHaveAttribute('data-x', '104');
  await expect(handle).toHaveAttribute('data-y', '104');
  await context.close();
});

test('secondary touch does not move the active signal handle', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Multi-touch uses Chromium CDP input events.');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/');
  const handle = page.locator('[data-signal-handle="transmitter"]');
  const transmitterX = page.getByRole('slider', { name: 'Transmitter X' });
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.locator('.signal-toy__hit-area').boundingBox();
  expect(box).not.toBeNull();
  const client = await context.newCDPSession(page);
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x, y }],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { id: 1, x, y },
      { id: 2, x: x + 20, y },
    ],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { id: 1, x: x + 20, y },
      { id: 2, x: x + 80, y },
    ],
  });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const finalX = Number(await handle.getAttribute('data-x'));
  expect(finalX).toBeGreaterThan(104);
  expect(finalX).toBeLessThan(145);
  expect(Number(await transmitterX.inputValue())).toBe(finalX);
  await context.close();
});

test('diagrams remain accessible and clean at 320px and 200% text', async ({ page }) => {
  const largeText = 'html { font-size: 200% !important; }';
  for (const route of ['/', '/work/?view=cards', '/work/chronos-dsp/']) {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(route);
    await page.addStyleTag({ content: largeText });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((violation) =>
      ['serious', 'critical'].includes(violation.impact ?? ''),
    );
    expect(
      serious.map((violation) => violation.id),
      route,
    ).toEqual([]);
  }
});

test('mobile project title precedes its schematic', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/work/?view=cards');
  const title = await page.locator('#project-chronos-dsp h3').boundingBox();
  const stage = await page.locator('#project-chronos-dsp .project-card__stage').boundingBox();
  expect(title?.y).toBeLessThan(stage?.y ?? 0);
});

test('project cards keep diagram captions and evidence inside their bounds', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/work/?view=cards']) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.project-card:visible')).toHaveCount(12);
      for (const textScale of [100, 200]) {
        if (textScale === 200) {
          await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
        }
        const clipped = await page.locator('.project-card').evaluateAll((cards) =>
          cards.flatMap((card) => {
            const bounds = card.getBoundingClientRect();
            return [
              ...card.querySelectorAll('.project-visual__caption-text, .project-visual__evidence'),
            ]
              .filter((element) => {
                const rect = element.getBoundingClientRect();
                return rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1;
              })
              .map((element) => element.textContent?.trim());
          }),
        );
        expect(clipped, `${route} at ${width}px and ${textScale}% text`).toEqual([]);
      }
    }
  }
});

test('project diagram stages do not leave empty space below captions', async ({ page }) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/work/?view=cards']) {
      await page.goto(route);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.project-card:visible')).toHaveCount(12);
      const gaps = await page.locator('.project-visual__root').evaluateAll((figures) =>
        figures.map((figure) => {
          const caption = figure.querySelector('figcaption');
          const stage = figure.closest('.project-card__stage');
          if (!caption || !stage) return 0;
          return stage.getBoundingClientRect().bottom - caption.getBoundingClientRect().bottom;
        }),
      );
      expect(Math.max(...gaps), `${route} at ${width}px`).toBeLessThanOrEqual(32);
    }
  }
});

test('signal toy RF presets and TraceInspector anomaly presets update telemetry and URL stage', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('[data-toy-preset="null"]').click();
  await expect(page.locator('[data-toy-preset="null"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-toy-delta]')).toContainText('Δτ');
  await expect(page.locator('[data-toy-gain]')).toContainText('RX');
  await expect(page.locator('[data-toy-scope]')).toBeVisible();

  await page.goto('/work/chronos-dsp/');
  const inspector = page.locator('.trace-inspector__root');
  await inspector.scrollIntoViewIfNeeded();
  const cfoBtn = page.getByRole('button', { name: 'CFO Drift' });
  await expect(cfoBtn).toBeEnabled();
  await cfoBtn.click();
  await expect(cfoBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\?stage=1/);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page).toHaveURL(/\?stage=2/);
});
