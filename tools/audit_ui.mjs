import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = process.cwd();
const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1280x800', width: 1280, height: 800 },
];
const BASE_ROUTES = ['/', '/about/', '/work/'];
const REQUIRED_DIAGRAMS = [
  'signal-path',
  'local-system',
  'constellation',
  'counter-ledger',
  'memory-grid',
  'instruction-trace',
];
const SLACK = 1.5;
const CONNECTOR_SNAP_PX = 8;
const CLS_LIMIT = 0.02;
const JANK_FRAME_MS = 32;
const JANK_CAP = 15;
const WEIGHTS = { errors: 10, overflow: 10, diagram: 8, overlap: 8, canvas: 6, cls: 5 };

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
};

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function parseArgs(argv) {
  const options = {
    distDir: join(ROOT, 'dist'),
    outDir: join(ROOT, '_audit_shots'),
    noBuild: false,
    build: false,
    customDist: false,
    allWorkRoutes: false,
    software: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--no-build') options.noBuild = true;
    else if (arg === '--build') options.build = true;
    else if (arg === '--all-work') options.allWorkRoutes = true;
    else if (arg === '--software') options.software = true;
    else if (arg.startsWith('--dist=')) {
      options.distDir = resolve(ROOT, arg.slice('--dist='.length));
      options.customDist = true;
    } else if (arg === '--dist' && argv[i + 1]) {
      options.distDir = resolve(ROOT, argv[i + 1]);
      options.customDist = true;
      i += 1;
    } else if (arg.startsWith('--out=')) {
      options.outDir = resolve(ROOT, arg.slice('--out='.length));
    } else if (arg === '--out' && argv[i + 1]) {
      options.outDir = resolve(ROOT, argv[i + 1]);
      i += 1;
    }
  }
  return options;
}

function newestMtime(directory) {
  let newest = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? newestMtime(path) : statSync(path).mtimeMs);
  }
  return newest;
}

function ensureSite(options) {
  const index = join(options.distDir, 'index.html');
  const hasDist = existsSync(index);
  if (options.customDist) {
    if (!hasDist) throw new Error(`dist directory missing index.html: ${options.distDir}`);
    return;
  }
  if (options.noBuild) {
    if (!hasDist) throw new Error('dist/ is missing and --no-build was passed');
    return;
  }
  const stale = hasDist && newestMtime(join(ROOT, 'src')) > statSync(index).mtimeMs;
  if (!hasDist || stale || options.build) {
    console.log(
      hasDist
        ? 'dist/ is stale or --build was passed: running npm run build'
        : 'dist/ is missing: running npm run build',
    );
    const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
    if (build.status !== 0) throw new Error(`npm run build exited with status ${build.status}`);
  }
}

// Discover every /work/<slug>/ page containing an inline diagram so all six
// diagram types stay audited regardless of homepage curation or project order.
function discoverRoutes(distDir, includeAllWork) {
  const workDir = join(distDir, 'work');
  const detailRoutes = [];
  if (existsSync(workDir)) {
    for (const entry of readdirSync(workDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const htmlPath = join(workDir, entry.name, 'index.html');
      if (!existsSync(htmlPath)) continue;
      if (includeAllWork) {
        detailRoutes.push(`/work/${entry.name}/`);
        continue;
      }
      const html = readFileSync(htmlPath, 'utf8');
      if (html.includes('project-visual__root')) {
        detailRoutes.push(`/work/${entry.name}/`);
      }
    }
  }
  detailRoutes.sort();
  return [...BASE_ROUTES, ...detailRoutes];
}

const routeSlug = (route) =>
  route === '/' ? 'home' : route.replace(/^\/|\/$/g, '').replaceAll('/', '-');

function startStaticServer(distDir) {
  const root = resolve(distDir);
  const server = createServer((req, res) => {
    const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    let pathname;
    try {
      pathname = decodeURIComponent(reqUrl.pathname);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }
    const rel = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    let candidate = join(root, rel);
    if (!candidate.startsWith(root)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      candidate = join(candidate, 'index.html');
    } else if (!existsSync(candidate) && !extname(candidate)) {
      const nested = join(candidate, 'index.html');
      if (existsSync(nested)) candidate = nested;
    }
    if (!existsSync(candidate) || statSync(candidate).isDirectory()) {
      const notFound = join(root, '404.html');
      if (existsSync(notFound)) {
        res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
        res.end(readFileSync(notFound));
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
      return;
    }
    const contentType = MIME_TYPES[extname(candidate).toLowerCase()] ?? 'application/octet-stream';
    res.writeHead(200, { 'content-type': contentType });
    res.end(readFileSync(candidate));
  });

  return new Promise((resolveServer, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolveServer({
        origin: `http://127.0.0.1:${addr.port}`,
        stop: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

// Installed before any page script so buffered layout-shift and long-task
// entries from the initial load are captured.
const instrument = () => {
  window.__audit = { cls: 0, longTasks: [] };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__audit.cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__audit.longTasks.push(entry.duration);
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
};

const inspectPageSnapshot = (connectorSnapPx) => {
  const box = (element) => {
    const rect = element.getBoundingClientRect();
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      right: rect.right,
      bottom: rect.bottom,
    };
  };
  const isVisible = (element) => {
    if (element.getClientRects().length === 0) return false;
    const style = getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden';
  };

  const inspectSvg = (svg) => {
    const frame = box(svg);
    const screenCtm = svg.getScreenCTM();
    const inverse = screenCtm ? screenCtm.inverse() : null;
    const scale = screenCtm ? Math.abs(screenCtm.a) : 1;

    const visibleLayouts = [...svg.querySelectorAll('[data-layout]')]
      .filter(isVisible)
      .map((el) => el.getAttribute('data-layout'));

    const texts = [...svg.querySelectorAll('text')]
      .filter(isVisible)
      .map((el) => ({
        text: (el.textContent ?? '').trim().replace(/\s+/g, ' '),
        fontSizePx: Number((Number.parseFloat(getComputedStyle(el).fontSize) * scale).toFixed(2)),
        box: box(el),
      }))
      .filter((item) => item.text.length > 0 && item.box.width > 0 && item.box.height > 0);

    const textOutside = texts
      .filter(
        (t) =>
          t.box.x < frame.x - 1 ||
          t.box.y < frame.y - 1 ||
          t.box.right > frame.right + 1 ||
          t.box.bottom > frame.bottom + 1,
      )
      .map((t) => t.text);

    const textOverlaps = [];
    for (let i = 0; i < texts.length; i += 1) {
      for (let j = i + 1; j < texts.length; j += 1) {
        const a = texts[i].box;
        const b = texts[j].box;
        const w = Math.min(a.right, b.right) - Math.max(a.x, b.x);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
        if (w > 1 && h > 1) textOverlaps.push(`${texts[i].text} / ${texts[j].text}`);
      }
    }

    const activeLayout = [...svg.querySelectorAll('[data-layout]')].find(isVisible) ?? svg;
    const nodeBoundsInSvg = (name) => {
      const node = [...activeLayout.querySelectorAll('[data-node]')].find(
        (el) => el.getAttribute('data-node') === name,
      );
      if (!node || !inverse || typeof node.getBBox !== 'function') return null;
      const b = node.getBBox();
      const matrix = node.getScreenCTM();
      if (!matrix) return null;
      const pts = [
        [b.x, b.y],
        [b.x + b.width, b.y],
        [b.x, b.y + b.height],
        [b.x + b.width, b.y + b.height],
      ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(matrix).matrixTransform(inverse));
      return {
        left: Math.min(...pts.map((p) => p.x)),
        right: Math.max(...pts.map((p) => p.x)),
        top: Math.min(...pts.map((p) => p.y)),
        bottom: Math.max(...pts.map((p) => p.y)),
      };
    };
    const distToBounds = (pt, bounds) => {
      const x = Math.max(bounds.left, Math.min(pt.x, bounds.right));
      const y = Math.max(bounds.top, Math.min(pt.y, bounds.bottom));
      return Math.hypot(pt.x - x, pt.y - y);
    };

    const detached = [];
    if (inverse) {
      for (const conn of [...activeLayout.querySelectorAll('[data-connector]')].filter(isVisible)) {
        const fromName = conn.getAttribute('data-from') ?? '';
        const toName = conn.getAttribute('data-to') ?? '';
        if (!fromName && !toName) continue;
        if (typeof conn.getTotalLength !== 'function') continue;
        const total = conn.getTotalLength();
        const start = conn.getPointAtLength(0);
        const end = conn.getPointAtLength(total);
        const matrix = conn.getScreenCTM();
        if (!matrix) continue;
        const startPt = new DOMPoint(start.x, start.y)
          .matrixTransform(matrix)
          .matrixTransform(inverse);
        const endPt = new DOMPoint(end.x, end.y).matrixTransform(matrix).matrixTransform(inverse);
        const from = nodeBoundsInSvg(fromName);
        const to = nodeBoundsInSvg(toName);
        const name = conn.getAttribute('data-connector') ?? '(unnamed)';
        if (!from || !to) detached.push(`${name}: missing node (${fromName}→${toName})`);
        else if (distToBounds(startPt, from) > connectorSnapPx) {
          detached.push(`${name}: start detached from ${fromName}`);
        } else if (distToBounds(endPt, to) > connectorSnapPx) {
          detached.push(`${name}: end detached from ${toName}`);
        }
      }
    }

    return {
      frame,
      visibleLayouts,
      visibleTextCount: texts.length,
      minFontPx: texts.length ? Math.min(...texts.map((t) => t.fontSizePx)) : null,
      textOutside,
      textOverlaps,
      detached,
    };
  };

  const roots = [...document.querySelectorAll('.project-visual__root')].map((root) => {
    const card =
      root.closest('[data-project-card]') ??
      root.closest('.case-body') ??
      root.closest('.project-card__stage');
    const svg = root.querySelector('svg');
    const collect = (selector, attribute) =>
      [...root.querySelectorAll(selector)].map((el) => ({
        name: el.getAttribute(attribute) ?? '(unnamed)',
        tag: el.tagName.toLowerCase(),
        visible: isVisible(el),
        box: box(el),
      }));
    return {
      id: root.id || '(no id)',
      diagram: root.getAttribute('data-diagram') ?? 'unknown',
      box: box(root),
      card: card ? box(card) : null,
      svg: svg ? inspectSvg(svg) : null,
      nodes: collect('[data-node]', 'data-node'),
      connectors: collect('[data-connector]', 'data-connector'),
    };
  });

  const canvases = [...document.querySelectorAll('canvas')].map((canvas) => ({
    className: canvas.className || '(no class)',
    visible: isVisible(canvas),
    box: box(canvas),
    widthAttr: canvas.width,
    heightAttr: canvas.height,
  }));

  const heroEl = document.querySelector('main > section');
  const hero = heroEl ? box(heroEl) : null;

  return {
    viewport: { width: window.innerWidth, height: window.innerHeight },
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    cardCount: document.querySelectorAll('[data-project-card]').length,
    hero,
    canvases,
    roots,
  };
};

// Samples rAF frame deltas while scrolling through the entire document.
const scrollPass = (jankFrameMs) =>
  new Promise((resolveScroll) => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const step = Math.max(24, max / 90);
    const deltas = [];
    let last = performance.now();
    const finish = () => {
      const samples = deltas.slice(1);
      const sorted = [...samples].sort((a, b) => a - b);
      resolveScroll({
        frames: samples.length,
        over32: samples.filter((d) => d > jankFrameMs).length,
        worst: Number(Math.max(0, ...samples).toFixed(1)),
        p95: Number((sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1)),
        maxScroll: max,
        scrolled: window.scrollY,
      });
    };
    const tick = (now) => {
      deltas.push(now - last);
      last = now;
      window.scrollTo({ top: Math.min(max, window.scrollY + step), behavior: 'instant' });
      if (deltas.length >= 240 || window.scrollY >= max - 1) requestAnimationFrame(finish);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

const startFrameSampler = () => {
  window.__frameSampler = { active: true, deltas: [], last: performance.now() };
  const tick = (now) => {
    const s = window.__frameSampler;
    if (!s || !s.active) return;
    s.deltas.push(now - s.last);
    s.last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const stopFrameSampler = (jankFrameMs) => {
  const s = window.__frameSampler;
  if (!s) return { frames: 0, over32: 0, worst: 0, p95: 0 };
  s.active = false;
  const samples = s.deltas.slice(1);
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    frames: samples.length,
    over32: samples.filter((d) => d > jankFrameMs).length,
    worst: Number(Math.max(0, ...samples).toFixed(1)),
    p95: Number((sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1)),
  };
};

const contains = (outer, inner, slack = SLACK) =>
  inner.x >= outer.x - slack &&
  inner.y >= outer.y - slack &&
  inner.right <= outer.right + slack &&
  inner.bottom <= outer.bottom + slack;

const fmtBox = (b) =>
  `${b.width.toFixed(1)}x${b.height.toFixed(1)} @ ${b.x.toFixed(1)},${b.y.toFixed(1)}`;

const isLinearNode = (node) =>
  node.tag === 'path' || node.tag === 'line' || node.tag === 'polyline';

function inspectDiagrams(snapshot) {
  const issues = [];
  const overlaps = [];
  const stats = {
    previews: snapshot.roots.length,
    diagramTypes: [],
    nodes: 0,
    connectors: 0,
    hidden: 0,
    compactOnDesktop: 0,
    minFontPx: null,
  };

  for (const root of snapshot.roots) {
    if (!stats.diagramTypes.includes(root.diagram)) stats.diagramTypes.push(root.diagram);

    if (root.box.width <= 0.5 || root.box.height <= 0.5) {
      issues.push(`preview ${root.id}: zero-area ${fmtBox(root.box)}`);
      continue;
    }
    if (root.card && !contains(root.card, root.box)) {
      issues.push(`preview ${root.id}: escapes its card ${fmtBox(root.box)}`);
    }
    if (!root.svg) {
      issues.push(`preview ${root.id}: missing <svg>`);
      continue;
    }

    if (root.svg.visibleLayouts.includes('compact')) {
      stats.compactOnDesktop += 1;
      issues.push(
        `preview ${root.id} (${root.diagram}): rendered compact layout at desktop width ${root.box.width.toFixed(1)}px`,
      );
    } else if (!root.svg.visibleLayouts.includes('full')) {
      issues.push(`preview ${root.id} (${root.diagram}): missing visible full layout`);
    }

    if (typeof root.svg.minFontPx === 'number') {
      stats.minFontPx =
        stats.minFontPx === null
          ? root.svg.minFontPx
          : Math.min(stats.minFontPx, root.svg.minFontPx);
    }

    for (const label of root.svg.textOutside) {
      issues.push(`label "${label}" in ${root.id} (${root.diagram}): clipped outside SVG`);
    }
    for (const pair of root.svg.textOverlaps) {
      issues.push(`labels "${pair}" in ${root.id} (${root.diagram}): overlap`);
    }
    for (const msg of root.svg.detached) {
      issues.push(`connector in ${root.id} (${root.diagram}): ${msg}`);
    }

    const visibleBoxNodes = [];
    for (const [kind, elements] of [
      ['node', root.nodes],
      ['connector', root.connectors],
    ]) {
      for (const el of elements) {
        if (!el.visible) {
          stats.hidden += 1;
          continue;
        }
        stats[kind === 'node' ? 'nodes' : 'connectors'] += 1;
        const flat =
          kind === 'node' && !isLinearNode(el)
            ? el.box.width <= 0.5 || el.box.height <= 0.5
            : el.box.width <= 0.5 && el.box.height <= 0.5;
        if (flat) {
          issues.push(`${kind} ${el.name} in ${root.id}: zero-area ${fmtBox(el.box)}`);
        }
        if (!contains(root.box, el.box)) {
          issues.push(`${kind} ${el.name} in ${root.id}: clipped by preview`);
        }
        if (kind === 'node' && !isLinearNode(el)) visibleBoxNodes.push(el);
      }
    }

    // Check sibling box nodes for accidental overlap while allowing intentional nesting
    // (where one box fully contains the other).
    for (let i = 0; i < visibleBoxNodes.length; i += 1) {
      for (let j = i + 1; j < visibleBoxNodes.length; j += 1) {
        const a = visibleBoxNodes[i];
        const b = visibleBoxNodes[j];
        if (contains(a.box, b.box, 2) || contains(b.box, a.box, 2)) continue;
        const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.x, b.box.x);
        const h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.y, b.box.y);
        if (w > 2 && h > 2) {
          overlaps.push(
            `nodes ${a.name} and ${b.name} in ${root.id} overlap ${w.toFixed(1)}x${h.toFixed(1)}`,
          );
        }
      }
    }
  }

  for (let i = 0; i < snapshot.roots.length; i += 1) {
    for (let j = i + 1; j < snapshot.roots.length; j += 1) {
      const a = snapshot.roots[i].box;
      const b = snapshot.roots[j].box;
      const w = Math.min(a.right, b.right) - Math.max(a.x, b.x);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
      if (w > 1 && h > 1) {
        overlaps.push(
          `previews ${snapshot.roots[i].id} and ${snapshot.roots[j].id} overlap ${w.toFixed(1)}x${h.toFixed(1)}`,
        );
      }
    }
  }

  return { issues, overlaps, stats };
}

function inspectCanvases(snapshot) {
  const issues = [];
  for (const canvas of snapshot.canvases) {
    if (!canvas.visible) continue;
    if (canvas.box.width <= 0.5 || canvas.box.height <= 0.5) {
      issues.push(`canvas "${canvas.className}": zero-area ${fmtBox(canvas.box)}`);
    }
  }
  return {
    count: snapshot.canvases.length,
    visible: snapshot.canvases.filter((c) => c.visible).length,
    issues,
  };
}

const probeWebGLRenderer = () => {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return 'unavailable';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return String(renderer || 'unknown');
  } catch {
    return 'error';
  }
};

const summarizeLongTasks = (tasks) => ({
  count: tasks.length,
  total: Number(tasks.reduce((sum, d) => sum + d, 0).toFixed(1)),
  worst: Number(Math.max(0, ...tasks).toFixed(1)),
});

async function runWithLongTasks(page, fn) {
  const before = await page.evaluate(() => (window.__audit?.longTasks ?? []).length);
  const result = await fn();
  await wait(80);
  const added = await page.evaluate(
    (start) => (window.__audit?.longTasks ?? []).slice(start),
    before,
  );
  return { result, longTasks: summarizeLongTasks(added) };
}

async function runHeroPointerPass(page, snapshot) {
  if (!snapshot.hero || snapshot.hero.width < 100 || snapshot.hero.height < 100) {
    return null;
  }
  const h = snapshot.hero;
  const startX = Math.max(0, h.x + h.width * 0.56);
  const endX = Math.min(snapshot.viewport.width - 8, h.x + h.width * 0.92);
  const topY = Math.max(8, h.y + h.height * 0.22);
  const bottomY = Math.min(snapshot.viewport.height - 8, h.y + h.height * 0.78);
  const midY = (topY + bottomY) / 2;

  const { result: frames, longTasks } = await runWithLongTasks(page, async () => {
    await page.evaluate(startFrameSampler);
    const points = [
      [startX, topY],
      [endX, midY],
      [(startX + endX) / 2, bottomY],
      [endX - 24, topY + 24],
      [startX + 16, midY],
    ];
    for (const [x, y] of points) {
      await page.mouse.move(x, y, { steps: 6 });
      await wait(60);
    }
    return await page.evaluate(stopFrameSampler, JANK_FRAME_MS);
  });
  return { ...frames, longTasks };
}

async function runCardHoverPass(page) {
  const count = await page.locator('[data-project-card]').count();
  const limit = Math.min(count, 3);
  if (limit === 0) return { hovered: 0, frames: null, longTasks: summarizeLongTasks([]) };

  const { result, longTasks } = await runWithLongTasks(page, async () => {
    await page.evaluate(startFrameSampler);
    let hovered = 0;
    for (let i = 0; i < limit; i += 1) {
      const card = page.locator('[data-project-card]').nth(i);
      await card.scrollIntoViewIfNeeded();
      const box = await card.boundingBox();
      if (!box || box.width < 10 || box.height < 10) continue;
      await page.mouse.move(box.x + box.width * 0.5, box.y + Math.min(box.height * 0.4, 140), {
        steps: 4,
      });
      await wait(120);
      hovered += 1;
    }
    const frames = await page.evaluate(stopFrameSampler, JANK_FRAME_MS);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await wait(150);
    return { hovered, frames };
  });
  return { ...result, longTasks };
}

async function auditRoute(browser, origin, viewport, route, outDir) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });
  await context.addInitScript(instrument);
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('requestfailed', (req) => {
    const failure = req.failure()?.errorText ?? 'unknown';
    if (!failure.includes('ERR_ABORTED')) failedRequests.push(`${req.url()} ${failure}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.url()} HTTP ${res.status()}`);
  });

  const url = `${origin}${route}`;
  const response = await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
  if (!response || response.status() >= 400) {
    failedRequests.push(`${url} HTTP ${response?.status() ?? 'no response'}`);
  }
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await wait(350);

  const initial = await page.evaluate(inspectPageSnapshot, CONNECTOR_SNAP_PX);

  let foldShot = null;
  if (route === '/') {
    const foldPath = join(outDir, viewport.name, 'home-fold.png');
    await page.screenshot({ path: foldPath, fullPage: false });
    foldShot = foldPath;
  }

  const heroPointer = route === '/' ? await runHeroPointerPass(page, initial) : null;
  const hover =
    route === '/' || route === '/work/'
      ? await runCardHoverPass(page)
      : { hovered: 0, frames: null, longTasks: summarizeLongTasks([]) };
  const scrollRun = await runWithLongTasks(page, () => page.evaluate(scrollPass, JANK_FRAME_MS));
  const frames = { ...scrollRun.result, longTasks: scrollRun.longTasks };
  await wait(300);

  const webglRenderer =
    route === '/' && viewport.name === VIEWPORTS[0].name
      ? await page.evaluate(probeWebGLRenderer)
      : null;

  const perf = await page.evaluate(() => ({
    cls: Number((window.__audit?.cls ?? 0).toFixed(4)),
    longTasks: (window.__audit?.longTasks ?? []).map((d) => Number(d.toFixed(1))),
  }));
  const final = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await wait(200);
  const shotPath = join(outDir, viewport.name, `${routeSlug(route)}.png`);
  await page.screenshot({ path: shotPath, fullPage: true });
  await context.close();

  const diagrams = inspectDiagrams(initial);
  const canvases = inspectCanvases(initial);
  const errors = [...new Set([...consoleErrors, ...pageErrors, ...failedRequests])];
  const longTasks = {
    count: perf.longTasks.length,
    total: Number(perf.longTasks.reduce((sum, d) => sum + d, 0).toFixed(1)),
    worst: Number(Math.max(0, ...perf.longTasks).toFixed(1)),
  };

  const totalJankFrames = frames.over32 + (heroPointer?.over32 ?? 0) + (hover.frames?.over32 ?? 0);

  const penalties = {};
  if (errors.length > 0) penalties.errors = WEIGHTS.errors;
  if (
    initial.scrollWidth > initial.viewport.width + 1 ||
    final.scrollWidth > final.innerWidth + 1
  ) {
    penalties.overflow = WEIGHTS.overflow;
  }
  if (diagrams.issues.length > 0) penalties.diagram = WEIGHTS.diagram;
  if (diagrams.overlaps.length > 0) penalties.overlap = WEIGHTS.overlap;
  if (canvases.issues.length > 0) penalties.canvas = WEIGHTS.canvas;
  if (perf.cls > CLS_LIMIT) penalties.cls = WEIGHTS.cls;
  penalties.jank = Math.min(JANK_CAP, totalJankFrames);

  return {
    viewport: viewport.name,
    route,
    webglRenderer,
    screenshot: shotPath,
    foldScreenshot: foldShot,
    consoleErrors,
    pageErrors,
    failedRequests,
    overflow: {
      initial: { scrollWidth: initial.scrollWidth, innerWidth: initial.viewport.width },
      final,
    },
    diagrams,
    canvases,
    cls: perf.cls,
    longTasks,
    frames,
    heroPointer,
    hover,
    penalties,
    points: Object.values(penalties).reduce((sum, v) => sum + v, 0),
    hardFailure: Boolean(
      penalties.errors ||
      penalties.overflow ||
      penalties.diagram ||
      penalties.overlap ||
      penalties.canvas ||
      penalties.cls,
    ),
  };
}

function printTable(cells) {
  const rows = cells.map((c) => ({
    viewport: c.viewport,
    route: c.route,
    errors: c.penalties.errors ? `FAIL(${c.penalties.errors})` : 'ok',
    overflow: c.penalties.overflow
      ? `FAIL(${c.overflow.initial.scrollWidth}>${c.overflow.initial.innerWidth})`
      : 'ok',
    diagrams: c.diagrams.issues.length
      ? `FAIL(${c.diagrams.issues.length})`
      : `ok ${c.diagrams.stats.previews}r/${c.diagrams.stats.nodes}n`,
    overlap: c.diagrams.overlaps.length ? `FAIL(${c.diagrams.overlaps.length})` : 'ok',
    canvas: c.canvases.issues.length
      ? `FAIL(${c.canvases.issues.length})`
      : `ok(${c.canvases.visible})`,
    cls: c.cls.toFixed(3),
    scrollJank: `${c.frames.over32}/${c.frames.frames}`,
    heroJank: c.heroPointer ? `${c.heroPointer.over32}/${c.heroPointer.frames}` : '-',
    hoverJank: c.hover.frames ? `${c.hover.frames.over32}/${c.hover.frames.frames}` : '-',
    longTasks: `${c.longTasks.count}(${(c.heroPointer?.longTasks?.count ?? 0) + (c.hover?.longTasks?.count ?? 0) + (c.frames?.longTasks?.count ?? 0)})`,
    worst: `${Math.max(c.frames.worst, c.heroPointer?.worst ?? 0, c.hover.frames?.worst ?? 0)}ms`,
    points: String(c.points),
  }));
  const columns = [
    ['viewport', 'VIEWPORT'],
    ['route', 'ROUTE'],
    ['errors', 'ERR'],
    ['overflow', 'OVF'],
    ['diagrams', 'DIAGRAMS'],
    ['overlap', 'OVLP'],
    ['canvas', 'CANV'],
    ['cls', 'CLS'],
    ['scrollJank', 'SCR_JK'],
    ['heroJank', 'HERO_JK'],
    ['hoverJank', 'HOV_JK'],
    ['longTasks', 'LT(I)'],
    ['worst', 'WORST'],
    ['points', 'PTS'],
  ];
  const widths = columns.map(([key, heading]) =>
    Math.max(heading.length, ...rows.map((r) => String(r[key]).length)),
  );
  const line = (vals) =>
    vals
      .map((v, i) => String(v).padEnd(widths[i]))
      .join('  ')
      .trimEnd();
  console.log(line(columns.map(([, h]) => h)));
  for (const r of rows) console.log(line(columns.map(([k]) => r[k])));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  ensureSite(options);
  const routes = discoverRoutes(options.distDir, options.allWorkRoutes);

  mkdirSync(options.outDir, { recursive: true });
  for (const viewport of VIEWPORTS) {
    mkdirSync(join(options.outDir, viewport.name), { recursive: true });
  }

  const server = await startStaticServer(options.distDir);
  const browserMode = options.software
    ? 'headless-shell (software)'
    : 'chromium channel (hardware)';
  const cells = [];
  let browser;
  try {
    browser = await chromium.launch(options.software ? {} : { channel: 'chromium' });
    for (const viewport of VIEWPORTS) {
      for (const route of routes) {
        process.stdout.write(`auditing ${viewport.name} ${route}\n`);
        cells.push(await auditRoute(browser, server.origin, viewport, route, options.outDir));
      }
    }
  } finally {
    if (browser) await browser.close();
    await server.stop();
  }

  const webglRenderer = cells.find((c) => c.webglRenderer)?.webglRenderer ?? 'unknown';

  const seenDiagramTypes = new Set(cells.flatMap((c) => c.diagrams.stats.diagramTypes));
  const missingDiagramTypes = REQUIRED_DIAGRAMS.filter((t) => !seenDiagramTypes.has(t));

  const score = Math.max(
    0,
    Math.round(100 - cells.reduce((sum, c) => sum + c.points, 0) / cells.length),
  );
  const hardFailures = cells.filter((c) => c.hardFailure);

  console.log('');
  printTable(cells);
  console.log('');
  console.log(`Browser: ${browserMode} | WebGL renderer: ${webglRenderer}`);
  console.log(
    `Composite score: ${score}/100 (100 - mean cell penalty across ${cells.length} cells; jank frames are score-only)`,
  );
  console.log(
    `Diagram coverage: ${REQUIRED_DIAGRAMS.length - missingDiagramTypes.length}/${REQUIRED_DIAGRAMS.length} types` +
      (missingDiagramTypes.length ? ` (missing: ${missingDiagramTypes.join(', ')})` : ''),
  );
  console.log(
    `Hard failures: ${hardFailures.length}/${cells.length} cells` +
      (hardFailures.length
        ? ` (${hardFailures.map((c) => `${c.viewport} ${c.route}`).join(', ')})`
        : ''),
  );

  const issues = cells.flatMap((c) => [
    ...c.consoleErrors.map((t) => `${c.viewport} ${c.route}: console ${t}`),
    ...c.pageErrors.map((t) => `${c.viewport} ${c.route}: pageerror ${t}`),
    ...c.failedRequests.map((t) => `${c.viewport} ${c.route}: request ${t}`),
    ...c.diagrams.issues.map((t) => `${c.viewport} ${c.route}: ${t}`),
    ...c.diagrams.overlaps.map((t) => `${c.viewport} ${c.route}: ${t}`),
    ...c.canvases.issues.map((t) => `${c.viewport} ${c.route}: ${t}`),
    ...(c.cls > CLS_LIMIT ? [`${c.viewport} ${c.route}: CLS ${c.cls} > ${CLS_LIMIT}`] : []),
  ]);
  if (missingDiagramTypes.length > 0) {
    issues.push(`missing required diagram types: ${missingDiagramTypes.join(', ')}`);
  }
  if (issues.length > 0) {
    console.log('');
    for (const issue of issues) console.log(`- ${issue}`);
  }

  const report = {
    distDir: options.distDir,
    browserMode,
    webglRenderer,
    viewports: VIEWPORTS.map((v) => v.name),
    routes,
    requiredDiagrams: REQUIRED_DIAGRAMS,
    seenDiagramTypes: [...seenDiagramTypes].sort(),
    missingDiagramTypes,
    score,
    hardFailures: hardFailures.length,
    limits: {
      cls: CLS_LIMIT,
      jankFrameMs: JANK_FRAME_MS,
      connectorSnapPx: CONNECTOR_SNAP_PX,
      weights: WEIGHTS,
      jankCap: JANK_CAP,
    },
    cells,
  };
  writeFileSync(join(options.outDir, 'audit.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nReport: ${join(options.outDir, 'audit.json')}`);
  if (hardFailures.length > 0 || missingDiagramTypes.length > 0) process.exitCode = 1;
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
