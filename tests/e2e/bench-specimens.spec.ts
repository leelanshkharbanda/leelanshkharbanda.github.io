import { expect, test } from '@playwright/test';

const specimens = [
  {
    slug: 'cmos-standard-cells',
    values: ['43.7 ps', '45.2 ps'],
    caseSelector: '.extraction__readout strong',
    caseValues: ['43.7 ps', '45.2 ps'],
  },
  {
    slug: 'fsm-encoding',
    values: ['3', '5'],
    caseSelector: '.encoding__label span',
    caseValues: ['3 flip-flops', '5 flip-flops'],
  },
  {
    slug: 'speaker-verification',
    values: ['3.06%', '42.63%'],
    caseSelector: '.noise__headline, .noise__compact-row:last-of-type strong',
    caseValues: ['3.06%', '42.63%'],
  },
] as const;

test.use({ reducedMotion: 'reduce' });

test('all three mobile specimens are real, legible native links with matching case evidence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.hero-actions').getByRole('link', { name: 'Selected work' }).click();
  await expect(page).toHaveURL(/\/#selected-work$/);
  const bench = page.getByRole('region', { name: 'From the lab bench' });
  await expect(page.getByRole('heading', { name: 'Selected work' })).toBeInViewport();
  await expect(bench.getByRole('link')).toHaveCount(3);

  for (const specimen of specimens) {
    const link = page.locator('#bench-' + specimen.slug);
    // Nearest-edge scrolling may leave a fractional device pixel outside the viewport.
    await link.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link.locator('.specimen-value')).toHaveText([...specimen.values]);
    for (const value of await link.locator('.specimen-value').all()) {
      expect(
        await value.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)),
      ).toBeGreaterThanOrEqual(13);
    }
    const href = '/work/' + specimen.slug + '/?from=home&at=' + specimen.slug + '#course-evidence';
    await expect(link).toHaveAttribute('href', href);
  }

  const cmos = page.locator('#bench-cmos-standard-cells');
  await expect(cmos).toContainText('Extracted simulation');
  await expect(cmos).toContainText('1.08 V · 125 °C · slow corner');
  const fsm = page.locator('#bench-fsm-encoding');
  await expect(fsm).toContainText('State flops');
  await expect(fsm).toContainText('63 vs 84 generic cells');
  await expect(fsm.locator('.specimen-lane').first().locator('.flop--filled')).toHaveCount(3);
  await expect(fsm.locator('.specimen-lane').last().locator('.flop--filled')).toHaveCount(5);
  await expect(
    fsm
      .locator('.specimen-lane')
      .last()
      .evaluate((element) => {
        const label = element.querySelector('.data-label')!.getBoundingClientRect();
        const cells = element.querySelector('.specimen-flops')!.getBoundingClientRect();
        return label.right <= cells.left;
      }),
  ).resolves.toBe(true);
  const speaker = page.locator('#bench-speaker-verification');
  await expect(speaker).toContainText('Development EER');
  await expect(speaker).toContainText('Synthetic noise on probes only');
  for (const [card, ratios] of [
    [cmos, [43.7 / 60, 45.2 / 60]],
    [speaker, [3.06 / 50, 42.63 / 50]],
  ] as const) {
    const observed = await card.locator('.specimen-track').evaluateAll((tracks) =>
      tracks.map((track) => {
        const fill = track.querySelector('.specimen-fill')!;
        return fill.getBoundingClientRect().width / track.getBoundingClientRect().width;
      }),
    );
    expect(observed).toHaveLength(2);
    observed.forEach((ratio, index) =>
      expect(Math.abs(ratio - ratios[index]!)).toBeLessThan(0.015),
    );
  }

  for (const specimen of specimens) {
    const link = page.locator('#bench-' + specimen.slug);
    await link.click();
    await expect(page.locator('#course-evidence-title')).toBeInViewport();
    const caseText = await page
      .locator('#course-evidence ' + specimen.caseSelector)
      .allTextContents();
    // Check values despite the line wrapping / separated units inside the existing figures.
    const normalized = caseText.map((text) => text.replace(/\s+/gu, ' ').trim());
    for (const value of specimen.caseValues) expect(normalized).toContain(value);
    const back = page.locator('[data-proof-return]');
    await expect(back).toHaveAttribute('href', '/#bench-' + specimen.slug);
    await back.click();
    await expect(page).toHaveURL(new RegExp('/#bench-' + specimen.slug + '$'));
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 0.95 });
  }
});

test('specimen comparisons remain visible without hover or JavaScript at narrow width', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    hasTouch: true,
    reducedMotion: 'reduce',
    viewport: { width: 320, height: 664 },
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/#selected-work', baseURL).href);
    const bench = page.getByRole('region', { name: 'From the lab bench' });
    await expect(bench.getByRole('link')).toHaveCount(3);
    await expect(bench.locator('.specimen-value')).toHaveCount(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await page.locator('#bench-fsm-encoding').click();
    await expect(page).toHaveURL(
      /\/work\/fsm-encoding\/\?from=home&at=fsm-encoding#course-evidence$/,
    );
    await expect(page.locator('#course-evidence-title')).toBeInViewport();
  } finally {
    await context.close();
  }
});

test('comparison takeaways use the visible result and setup notes toggle from the keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/#selected-work');
  const bench = page.getByRole('region', { name: 'From the lab bench' });
  await expect(bench.locator('.sheet-difference strong')).toHaveText([
    '+1.5 ps',
    '−2',
    '+39.57 pp',
  ]);
  await expect(bench.locator('#bench-fsm-encoding .sheet-difference')).toContainText(
    'state flops with Gray',
  );
  const setup = bench.locator('.sheet-setup');
  const trigger = setup.locator('summary');
  await expect(setup.locator('dl')).toBeHidden();
  await trigger.focus();
  await expect(trigger).toBeFocused();
  expect((await trigger.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Enter');
  await expect(setup.locator('dl')).toBeVisible();
  await expect(setup.locator('dd')).toHaveCount(3);
  await expect(setup.locator('dd').first()).toContainText('not measurements on silicon');
  await expect(setup.locator('dd').last()).toContainText(
    'Only the probe recordings received synthetic noise',
  );
  await page.keyboard.press('Space');
  await expect(setup.locator('dl')).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(bench.getByRole('link')).toHaveCount(3);
});

test('the native setup also opens on a narrow touch screen without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
    viewport: { width: 320, height: 664 },
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/#selected-work', baseURL).href);
    const setup = page.locator('.sheet-setup');
    await setup.locator('summary').tap();
    await expect(setup.locator('dl')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await setup.locator('summary').tap();
    await expect(setup.locator('dl')).toBeHidden();
  } finally {
    await context.close();
  }
});
