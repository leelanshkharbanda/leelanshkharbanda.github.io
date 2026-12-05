import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ORIGIN = 'http://127.0.0.1:4331';
const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x800', width: 1280, height: 800 },
];
const ROUTES = [
  { path: '/', label: 'home' },
  { path: '/work/', label: 'work' },
  { path: '/work/chronos-dsp/', label: 'case-chronos-dsp' },
  { path: '/work/riscv-simulator/', label: 'case-riscv-simulator' },
];
const SHOTS = join(process.cwd(), '_verify_shots');

const failures = [];
const notes = [];
const metrics = {};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(url, timeout = 90_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await wait(300);
  }
  throw new Error(`server never came up at ${url}`);
}

function startPreview() {
  const preview = spawn('npx', ['astro', 'preview', '--host', '127.0.0.1', '--port', '4331'], {
    cwd: process.cwd(),
    stdio: 'ignore',
  });
  return preview;
}

const geometry = () => {
  const root = document.querySelector('.project-visual__root');
  if (!root) return null;
  const bounds = root.getBoundingClientRect();
  const collect = (selector) =>
    [...root.querySelectorAll(selector)]
      .map((element) => {
        const box = element.getBoundingClientRect();
        return {
          name: element.getAttribute(selector === '[data-node]' ? 'data-node' : 'data-connector'),
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
        };
      })
      .filter((element) => element.width > 0.5 || element.height > 0.5);
  return {
    bounds: { x: bounds.x, y: bounds.y, right: bounds.right, bottom: bounds.bottom },
    nodes: collect('[data-node]'),
    connectors: collect('[data-connector]'),
  };
};

function checkDiagram(value, label) {
  if (!value) return;
  const { bounds, nodes, connectors } = value;
  const slack = 1.5;
  if (nodes.length === 0) failures.push(`${label}: no visible data-node elements`);
  for (const node of nodes) {
    const area = node.width * node.height;
    if (node.width <= 0.5 && node.height <= 0.5)
      failures.push(`${label}: zero-extent node ${node.name}`);
    if (area > 0 && area < 60) failures.push(`${label}: zero-area node ${node.name}`);
    if (
      node.x < bounds.x - slack ||
      node.y < bounds.y - slack ||
      node.x + node.width > bounds.right + slack ||
      node.y + node.height > bounds.bottom + slack
    )
      failures.push(`${label}: clipped node ${node.name}`);
  }
  for (const connector of connectors) {
    if (connector.width <= 0.5 && connector.height <= 0.5)
      failures.push(`${label}: zero-length connector ${connector.name}`);
  }
  notes.push(`${label}: ${nodes.length} nodes, ${connectors.length} connectors`);
}

async function measureCls(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        let total = 0;
        const collect = (list) => {
          for (const entry of list.getEntries()) if (!entry.hadRecentInput) total += entry.value;
        };
        const observer = new PerformanceObserver((list) => collect(list));
        observer.observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => {
          observer.disconnect();
          resolve(Number(total.toFixed(4)));
        }, 2500);
      }),
  );
}

async function measureFrames(page, prepare) {
  await page.evaluate(prepare);
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const samples = [];
        let last = performance.now();
        const step = (now) => {
          samples.push(now - last);
          last = now;
          if (samples.length < 90) requestAnimationFrame(step);
          else {
            samples.sort((first, second) => first - second);
            resolve(Number(samples[Math.floor(samples.length * 0.95)].toFixed(2)));
          }
        };
        requestAnimationFrame(step);
      }),
  );
}

async function run() {
  rmSync(SHOTS, { recursive: true, force: true });
  mkdirSync(SHOTS, { recursive: true });

  const preview = startPreview();
  let browser;
  try {
    await waitForServer(ORIGIN);
    browser = await chromium.launch();

    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 2,
        reducedMotion: 'no-preference',
      });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console: ${message.text()}`);
      });
      page.on('pageerror', (error) => errors.push(`page: ${error.message}`));

      for (const route of ROUTES) {
        await page.goto(`${ORIGIN}${route.path}`, { waitUntil: 'load' });
        await wait(400);

        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        if (overflow.scrollWidth > overflow.innerWidth + 1)
          failures.push(
            `${viewport.name} ${route.path}: scrollWidth ${overflow.scrollWidth} > ${overflow.innerWidth}`,
          );

        checkDiagram(await page.evaluate(geometry), `${viewport.name} ${route.path} diagram`);

        const cls = await measureCls(page);
        metrics[`${viewport.name} ${route.path} cls`] = cls;
        if (cls > 0.02) failures.push(`${viewport.name} ${route.path}: CLS ${cls} > 0.02`);

        if (route.label === 'home') {
          await page.screenshot({
            path: join(SHOTS, `${viewport.name}-home-hero.png`),
            clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
          });
          await page.evaluate(() =>
            window.scrollTo({ top: window.innerHeight * 0.85, behavior: 'instant' }),
          );
          await wait(350);
          await page.screenshot({ path: join(SHOTS, `${viewport.name}-home-mid.png`) });
          await page.locator('#selected-work').scrollIntoViewIfNeeded();
          await wait(300);
          await page.locator('#selected-work .project-card').first().hover();
          await wait(400);
          await page.screenshot({ path: join(SHOTS, `${viewport.name}-home-cards.png`) });
          await page.locator('.site-footer').scrollIntoViewIfNeeded();
          await wait(350);
          await page.screenshot({ path: join(SHOTS, `${viewport.name}-home-footer.png`) });

          const horizontal = await measureFrames(page, () => {
            window.scrollTo({ top: window.innerHeight * 0.4, behavior: 'instant' });
          });
          metrics[`${viewport.name} home scroll p95`] = horizontal;
          if (horizontal > 24) failures.push(`${viewport.name} home: scroll p95 ${horizontal}ms`);

          const hoverCard = page.locator('#selected-work .project-card').first();
          await hoverCard.scrollIntoViewIfNeeded();
          const hoverFrames = await measureFrames(page, () => {
            document.querySelector('#selected-work .project-card')?.scrollIntoView();
          });
          metrics[`${viewport.name} home hover p95`] = hoverFrames;
          if (hoverFrames > 24) failures.push(`${viewport.name} home: hover p95 ${hoverFrames}ms`);
        }

        if (route.label === 'work') {
          await page.locator('.project-list .project-card').first().hover();
          await wait(400);
          await page.screenshot({ path: join(SHOTS, `${viewport.name}-work.png`) });
        }

        if (route.label.startsWith('case-')) {
          await page.evaluate(() =>
            window.scrollTo({ top: window.innerHeight * 1.4, behavior: 'instant' }),
          );
          await wait(350);
          await page.screenshot({ path: join(SHOTS, `${viewport.name}-${route.label}.png`) });
        }
      }

      for (const error of errors) failures.push(`${viewport.name}: ${error}`);
      await context.close();
    }

    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    const mobilePage = await mobile.newPage();
    await mobilePage.goto(`${ORIGIN}/`, { waitUntil: 'load' });
    await wait(400);
    const mobileOverflow = await mobilePage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    if (mobileOverflow.scrollWidth > mobileOverflow.innerWidth + 1)
      failures.push(
        `390x844 /: scrollWidth ${mobileOverflow.scrollWidth} > ${mobileOverflow.innerWidth}`,
      );
    await mobile.close();
  } finally {
    await browser?.close();
    preview.kill('SIGTERM');
  }

  console.log(JSON.stringify({ failures, notes, metrics }, null, 2));
  if (failures.length > 0) process.exitCode = 1;
}

await run();
