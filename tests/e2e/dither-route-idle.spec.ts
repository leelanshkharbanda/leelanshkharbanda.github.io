import { expect, test } from '@playwright/test';

for (const fallback of [false, true]) {
  test(`hidden reader routes do not draw the dither field (fallback: ${fallback})`, async ({
    page,
  }) => {
    await page.addInitScript((forceFallback) => {
      const counters = { draws: 0, bitmaps: 0 };
      Object.assign(window, { ditherProbe: counters });
      const getContext = HTMLCanvasElement.prototype.getContext;
      if (forceFallback) {
        Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
          value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
            if (type === 'webgl2' && this.matches('[data-dither-field]')) return null;
            return Reflect.apply(getContext, this, [type, ...args]);
          },
        });
      }
      const gl = WebGL2RenderingContext.prototype;
      const drawArrays = gl.drawArrays;
      gl.drawArrays = function (...args) {
        if ((this.canvas as HTMLCanvasElement).matches('[data-dither-field]')) counters.draws += 1;
        drawArrays.apply(this, args);
      };
      const c2d = CanvasRenderingContext2D.prototype;
      const put = c2d.putImageData;
      c2d.putImageData = function (this: CanvasRenderingContext2D, ...args: unknown[]) {
        if (this.canvas.matches('[data-dither-field]')) counters.bitmaps += 1;
        Reflect.apply(put, this, args);
      };
    }, fallback);
    const count = () =>
      page.evaluate(() => {
        const { draws, bitmaps } = (
          window as unknown as { ditherProbe: { draws: number; bitmaps: number } }
        ).ditherProbe;
        return draws + bitmaps;
      });
    const canvas = page.locator('[data-dither-field]');
    await page.goto('/resume/');
    await expect(canvas).toHaveCSS('opacity', '0');
    await expect(canvas).toHaveAttribute('data-motion', 'static');
    expect(await count()).toBe(0);
    await page.locator('.identity-link').click();
    await page.waitForURL(/\/$/);
    await expect(canvas).toHaveAttribute('data-motion', 'animated');
    await expect.poll(count).toBeGreaterThan(0);
    await page.locator('.desktop-nav .atlas-nav-list a[href="/work/"]').click();
    await page.waitForURL('**/work/');
    await expect(canvas).toHaveAttribute('data-motion', 'static');
    const before = await count();
    await page.mouse.move(600, 400);
    await page.waitForTimeout(200);
    expect(await count()).toBe(before);
    await page.goBack();
    await page.waitForURL(/\/$/);
    await expect(canvas).toHaveAttribute('data-motion', 'animated');
    await expect.poll(count).toBeGreaterThan(before);
  });
}
