// Desktop visual oracle for the polish campaign.
// Serves the built site, then checks 1440x900 and 1280x800 for console and page
// errors, horizontal overflow, diagram preview geometry, layout shift and frame
// times, and saves screenshots to _verify_shots/ for visual review.
//
// Usage: node tools/visual_verify.mjs [--skip-build]

import { execFile, spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const execFileAsync = promisify(execFile);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bin = (name) => join(root, 'node_modules', '.bin', name);
const port = Number(process.env.VERIFY_PORT ?? 4332);
const base = `http://127.0.0.1:${port}`;
const shotsDir = join(root, '_verify_shots');

const viewports = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x800', width: 1280, height: 800 },
];
const routes = [
  { path: '/', name: 'home' },
  { path: '/work/', name: 'work' },
  { path: '/work/chronos-dsp/', name: 'case-chronos-dsp' },
  { path: '/work/life-os/', name: 'case-life-os' },
];

const CLS_LIMIT = 0.02;
const FRAME_P95_LIMIT_MS = 50;

async function startPreview() {
  const child = spawn(bin('astro'), ['preview', '--host', '127.0.0.1', '--port', String(port)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let logs = '';
  child.stdout.on('data', (d) => (logs += d));
  child.stderr.on('data', (d) => (logs += d));
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`${base}/`);
      if (res.ok) return child;
    } catch {
      // Server not listening yet.
    }
    await sleep(500);
  }
  child.kill();
  throw new Error(`preview server did not start:\n${logs}`);
}

async function inspect(page) {
  return page.evaluate(() => {
    const isRendered = (el) => el.getClientRects().length > 0 && !el.closest('[hidden]');
    const width = document.documentElement.clientWidth;
    const diagrams = [...document.querySelectorAll('[data-node],[data-connector]')].filter(
      isRendered,
    );
    const problems = [];
    for (const el of diagrams) {
      const rect = el.getBoundingClientRect();
      const isConnector = el.hasAttribute('data-connector');
      const zeroArea = isConnector
        ? rect.width === 0 && rect.height === 0
        : rect.width === 0 || rect.height === 0;
      const clipped = rect.left < -1 || rect.right > width + 1;
      if (zeroArea || clipped) {
        problems.push(
          `${el.getAttribute(isConnector ? 'data-connector' : 'data-node')}: ${
            zeroArea ? 'zero-area' : 'clipped'
          }`,
        );
      }
    }
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      diagramCount: diagrams.length,
      diagramProblems: problems,
    };
  });
}

async function sampleFrames(page, ms) {
  return page.evaluate(async (duration) => {
    const deltas = [];
    let last = performance.now();
    const end = last + duration;
    await new Promise((resolve) => {
      const tick = (t) => {
        deltas.push(t - last);
        last = t;
        if (t < end) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    deltas.shift();
    deltas.sort((a, b) => a - b);
    const p95 = deltas[Math.floor(deltas.length * 0.95)] ?? 0;
    return { p95: Math.round(p95 * 10) / 10, frames: deltas.length };
  }, ms);
}

async function checkRoute(browser, viewport, route) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    reducedMotion: 'no-preference',
  });
  await context.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  const response = await page.goto(`${base}${route.path}`, { waitUntil: 'load' });
  if (!response || !response.ok()) errors.push(`HTTP ${response?.status()}`);
  await page.evaluate(() => document.fonts.ready);
  await sleep(900);

  const dir = join(shotsDir, viewport.name);
  await mkdir(dir, { recursive: true });
  const slug = route.name;
  await page.screenshot({ path: join(dir, `${slug}-top.png`) });

  const geometry = await inspect(page);
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.45));
  await sleep(700);
  await page.screenshot({ path: join(dir, `${slug}-mid.png`) });

  const scrollFrames = await page.evaluate(async () => {
    const deltas = [];
    let last = performance.now();
    const end = last + 1500;
    let y = window.scrollY;
    await new Promise((resolve) => {
      const tick = (t) => {
        deltas.push(t - last);
        last = t;
        window.scrollTo(0, (y += 18));
        if (t < end && y < document.documentElement.scrollHeight) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    deltas.shift();
    deltas.sort((a, b) => a - b);
    return { p95: Math.round((deltas[Math.floor(deltas.length * 0.95)] ?? 0) * 10) / 10 };
  });

  const card = page.locator('[data-project-card]').first();
  let hoverFrames = { p95: 0 };
  if (await card.count()) {
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    hoverFrames = await sampleFrames(page, 800);
  }

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await sleep(700);
  await page.locator('.site-footer').screenshot({ path: join(dir, `${slug}-footer.png`) });

  const cls = await page.evaluate(() => Math.round(window.__cls * 1000) / 1000);
  await context.close();

  if (geometry.scrollWidth > geometry.innerWidth) {
    errors.push(
      `horizontal overflow: scrollWidth ${geometry.scrollWidth} > ${geometry.innerWidth}`,
    );
  }
  for (const problem of geometry.diagramProblems) errors.push(`diagram ${problem}`);
  if (cls > CLS_LIMIT) errors.push(`CLS ${cls} > ${CLS_LIMIT}`);
  const worstP95 = Math.max(scrollFrames.p95, hoverFrames.p95);
  if (worstP95 > FRAME_P95_LIMIT_MS)
    errors.push(`frame p95 ${worstP95}ms > ${FRAME_P95_LIMIT_MS}ms`);

  return {
    viewport: viewport.name,
    route: route.path,
    scrollHeight,
    diagrams: geometry.diagramCount,
    cls,
    scrollFrameP95: scrollFrames.p95,
    hoverFrameP95: hoverFrames.p95,
    errors,
  };
}

async function main() {
  if (!process.argv.includes('--skip-build')) {
    await execFileAsync(bin('astro'), ['build'], { cwd: root, maxBuffer: 16 * 1024 * 1024 });
  }
  const server = await startPreview();
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const viewport of viewports) {
      for (const route of routes) {
        results.push(await checkRoute(browser, viewport, route));
      }
    }
  } finally {
    await browser.close();
    server.kill();
  }

  let failures = 0;
  for (const r of results) {
    const status = r.errors.length ? 'FAIL' : 'ok';
    failures += r.errors.length ? 1 : 0;
    console.log(
      `${status}  ${r.viewport}  ${r.route}  diagrams=${r.diagrams}  cls=${r.cls}  ` +
        `scrollP95=${r.scrollFrameP95}ms  hoverP95=${r.hoverFrameP95}ms`,
    );
    for (const error of r.errors) console.log(`      - ${error}`);
  }
  console.log(`screenshots: ${shotsDir}`);
  if (failures) {
    console.error(`${failures} route check(s) failed`);
    process.exitCode = 1;
  }
}

await main();
