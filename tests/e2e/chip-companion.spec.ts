import { expect, test } from '@playwright/test';

test('hero highlights hardware focus with interactive 3D chip companion', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.playground-hero');
  const chip = hero.locator('[data-chip-companion]');
  const trigger = hero.locator('[data-chip-trigger]');
  await expect(chip).toBeVisible();
  await expect(trigger).toBeVisible();
  await expect(chip).toHaveAttribute('data-mood', 'curious');

  const intro = await hero.locator('.hero-intro').textContent();
  expect(intro?.trim().length).toBeGreaterThan(20);
  expect(intro).not.toMatch(/IIIT Delhi/i);
  await expect(hero.locator('.hero-project-callout')).toHaveCount(0);

  const sketch = page.locator('.sketch-band [data-signal-toy]');
  await expect(sketch).toBeAttached();
  const heroBox = await hero.boundingBox();
  const sketchBox = await sketch.boundingBox();
  expect(heroBox).not.toBeNull();
  expect(sketchBox).not.toBeNull();
  expect(sketchBox!.y).toBeGreaterThan(heroBox!.y + heroBox!.height - 1);
});

test('chip companion eyes track pointer, settle with no idle loop, and react to click/keyboard', async ({
  page,
}) => {
  await page.goto('/');
  const chip = page.locator('[data-chip-companion]');
  const trigger = page.locator('[data-chip-trigger]');
  const status = page.locator('[data-chip-status]');
  await expect(chip).toBeVisible();

  await page.mouse.move(1150, 220);
  await expect
    .poll(async () =>
      chip.evaluate((el) => Math.abs(parseFloat(el.style.getPropertyValue('--eye-x') || '0'))),
    )
    .toBeGreaterThan(0.5);

  const eyeAfterMove = await chip.evaluate((el) => el.style.getPropertyValue('--eye-x'));
  expect(Number.parseFloat(eyeAfterMove)).not.toBe(0);

  // Confirm chip spring loop settles and makes zero style mutations when idle
  await page.waitForTimeout(900);
  const styleMutations = await chip.evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        let count = 0;
        const obs = new MutationObserver(() => {
          count += 1;
        });
        obs.observe(el, { attributes: true, attributeFilter: ['style'] });
        setTimeout(() => {
          obs.disconnect();
          resolve(count);
        }, 400);
      }),
  );
  expect(styleMutations).toBe(0);

  // Click cycles moods
  await trigger.click();
  await expect(chip).toHaveAttribute('data-mood', 'happy');
  await expect(status).toContainText('happy');

  // Keyboard Enter and Space cycle moods
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(chip).toHaveAttribute('data-mood', 'wink');
  await page.keyboard.press('Space');
  await expect(chip).toHaveAttribute('data-mood', 'spark');
  await page.keyboard.press('Enter');
  await expect(chip).toHaveAttribute('data-mood', 'sleepy');
  await page.keyboard.press('Enter');
  await expect(chip).toHaveAttribute('data-mood', 'curious');
});

test('chip responds on pointer-down, commits on release, and recovers interrupted presses', async ({
  page,
}) => {
  await page.goto('/');
  const chip = page.locator('[data-chip-companion]');
  const trigger = page.locator('[data-chip-trigger]');
  const box = await trigger.boundingBox();
  expect(box).not.toBeNull();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  const displacement = () =>
    chip.evaluate((el) => Number.parseFloat(el.style.getPropertyValue('--chip-press')));

  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect.poll(displacement).toBeGreaterThan(3);
  await expect(chip).toHaveAttribute('data-mood', 'curious');
  await page.mouse.up();
  await expect(chip).toHaveAttribute('data-mood', 'happy');

  // Leaving the button while held must not activate it on release.
  await page.mouse.down();
  await expect.poll(displacement).toBeGreaterThan(2);
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(chip).toHaveAttribute('data-mood', 'happy');

  await page.mouse.move(x, y);
  for (let i = 0; i < 5; i++) await page.mouse.click(x, y);
  await expect(chip).toHaveAttribute('data-mood', 'happy');
  await expect.poll(async () => Math.abs(await displacement())).toBeLessThan(0.1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.down();
  await expect.poll(displacement).toBe(0);
  await page.mouse.up();
  await expect(chip).toHaveAttribute('data-mood', 'wink');
});

test('chip companion respects OS and site reduced-motion settings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const chip = page.locator('[data-chip-companion]');
  const trigger = page.locator('[data-chip-trigger]');

  await page.mouse.move(1300, 180);
  await page.waitForTimeout(150);
  const eyeReduced = await chip.evaluate((el) => parseFloat(el.style.getPropertyValue('--eye-x')));
  expect(eyeReduced).toBe(0);

  await trigger.click();
  await expect(chip).toHaveAttribute('data-mood', 'happy');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Reduce motion' }).click();
  await page.mouse.move(200, 600);
  await page.waitForTimeout(150);
  const eyeSiteReduced = await chip.evaluate((el) =>
    parseFloat(el.style.getPropertyValue('--eye-x')),
  );
  expect(eyeSiteReduced).toBe(0);
});

test('chip companion hides interactive prompt and trigger without JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-chip-companion]')).toBeVisible();
  await expect(page.locator('[data-chip-caption]')).toBeHidden();
  await expect(page.locator('[data-chip-trigger]')).toBeHidden();
  await context.close();
});
