import { readFileSync, readdirSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = process.cwd();
const distDirectory = join(root, 'dist');
const assetDirectory = join(distDirectory, '_astro');
const fontDirectory = join(root, 'dist', 'fonts');
const failures = [];
const productionOrigin = new URL(process.env.SITE_URL ?? 'https://leelanshkharbanda.github.io')
  .origin;
const productionHostname = new URL(productionOrigin).hostname;

const gzipSize = (buffer) => gzipSync(buffer).length;
const files = readdirSync(assetDirectory);
const builtCssBytes = files
  .filter((file) => file.endsWith('.css'))
  .reduce((total, file) => total + gzipSize(readFileSync(join(assetDirectory, file))), 0);
// Count the native trace loader, deferred controller, URL helper, and shared
// Vite preload helper conservatively. Missing chunks must not read as a win.
const inspectorFiles = files.filter(
  (file) =>
    /^(TraceInspector|trace-native|finding-url|preload-helper)\./.test(file) &&
    file.endsWith('.js'),
);
const inspectorBytes = inspectorFiles.reduce(
  (total, file) => total + gzipSize(readFileSync(join(assetDirectory, file))),
  0,
);
for (const prefix of ['TraceInspector.', 'trace-native.', 'finding-url.']) {
  if (!inspectorFiles.some((file) => file.startsWith(prefix)))
    failures.push(`Missing native inspector chunk: ${prefix}`);
}
const signalToyBytes = files
  .filter((file) => /^SignalToy\./.test(file) && file.endsWith('.js'))
  .reduce((total, file) => total + gzipSize(readFileSync(join(assetDirectory, file))), 0);
const diagramInspectorBytes = files
  .filter((file) => /^(DiagramInspector|diagram-inspector)\./.test(file) && file.endsWith('.js'))
  .reduce((total, file) => total + gzipSize(readFileSync(join(assetDirectory, file))), 0);
const fontBytes = readdirSync(fontDirectory)
  .filter((file) => file.endsWith('.woff2'))
  .reduce((total, file) => total + statSync(join(fontDirectory, file)).size, 0);

if (inspectorBytes > 6_000)
  failures.push(`Inspector JavaScript exceeds 6 KB gzip: ${inspectorBytes}`);
if (signalToyBytes > 6_000)
  failures.push(`SignalToy JavaScript exceeds 6 KB gzip: ${signalToyBytes}`);
if (diagramInspectorBytes > 6_000)
  failures.push(`DiagramInspector JavaScript exceeds 6 KB gzip: ${diagramInspectorBytes}`);
if (fontBytes > 60_000) failures.push(`Fonts exceed 60 KB: ${fontBytes}`);

function htmlFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith('.html') ? [path] : [];
  });
}

function attribute(tag, name) {
  const matches = tag.match(
    new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\x60]+))`, 'i'),
  );
  return matches?.[1] ?? matches?.[2] ?? matches?.[3] ?? '';
}

function styleImports(css) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...stripped.matchAll(/@import\s*(?:url\(\s*)?(?:"([^"]*)"|'([^']*)'|([^\s;)]+))/gi)].map(
    ([, doubleQuoted, singleQuoted, bare]) => doubleQuoted ?? singleQuoted ?? bare,
  );
}

function cssBudget(html, route, file) {
  const routeUrl = new URL(route, productionOrigin);
  const visited = new Set();
  let linkedCssGzipBytes = 0;

  function addStylesheet(href, baseUrl) {
    const url = new URL(href, baseUrl);
    if (url.origin !== productionOrigin) {
      failures.push(`Unexpected external stylesheet in ${file}: ${url.href}`);
      return;
    }
    // Repeated links/imports to one built file do not require a second transfer.
    const pathname = decodeURIComponent(url.pathname);
    if (visited.has(pathname)) return;
    visited.add(pathname);
    const target = resolve(distDirectory, `.${pathname}`);
    const relativePath = relative(distDirectory, target);
    if (!relativePath || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
      failures.push(`Stylesheet resolves outside the build in ${file}: ${href}`);
      return;
    }
    let content;
    try {
      content = readFileSync(target);
    } catch {
      failures.push(`Missing built stylesheet in ${file}: ${href}`);
      return;
    }
    linkedCssGzipBytes += gzipSize(content);
    for (const imported of styleImports(content.toString('utf8'))) addStylesheet(imported, url);
  }

  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = attribute(tag, 'rel').toLowerCase().split(/\s+/);
    if (
      rel.includes('stylesheet') ||
      (rel.includes('preload') && attribute(tag, 'as') === 'style')
    ) {
      const href = attribute(tag, 'href').replaceAll('&amp;', '&');
      if (!href) failures.push(`Stylesheet has no href in ${file}`);
      else addStylesheet(href, routeUrl);
    }
  }
  const styleBlocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map(
    ([, css]) => css,
  );
  for (const css of styleBlocks) {
    for (const imported of styleImports(css)) addStylesheet(imported, routeUrl);
  }
  // Inline rules already travel in the HTML. Count them together at gzip size
  // rather than charging each declaration a separate compression header.
  const inlineCss = [
    ...styleBlocks,
    ...(html.match(/<[a-z][^>]*\sstyle\s*=[^>]*>/gi) ?? []).map((tag) => attribute(tag, 'style')),
  ]
    .join('\n')
    .trim();
  const inlineCssGzipBytes = inlineCss ? gzipSize(Buffer.from(inlineCss)) : 0;
  return {
    linkedCssGzipBytes,
    inlineCssGzipBytes,
    gzipBytes: linkedCssGzipBytes + inlineCssGzipBytes,
  };
}

const cssByRoute = {};
let maxCssBytes = 0;
let maxInlineBytes = 0;
let maxDiagramGzipBytes = 0;
let maxDiagramNodes = 0;
let thirdPartyRequests = 0;

for (const file of htmlFiles(distDirectory).sort()) {
  const html = readFileSync(file, 'utf8');
  const route = `/${relative(distDirectory, file).split(sep).join('/')}`.replace(
    /index\.html$/,
    '',
  );
  const css = cssBudget(html, route, file);
  cssByRoute[route] = css;
  maxCssBytes = Math.max(maxCssBytes, css.gzipBytes);
  if (css.gzipBytes > 30_000) failures.push(`CSS exceeds 30 KB gzip on ${route}: ${css.gzipBytes}`);
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .filter((match) => !/application\/ld\+json/i.test(match[0]))
    .map((match) => match[1])
    .join('\n');
  const inlineBytes = gzipSize(Buffer.from(scripts));
  maxInlineBytes = Math.max(maxInlineBytes, inlineBytes);
  if (inlineBytes > 125_000)
    failures.push(`Inline JavaScript exceeds 125 KB gzip in ${file}: ${inlineBytes}`);

  for (const match of html.matchAll(/<figure\b[^>]*project-visual__root[\s\S]*?<\/figure>/g)) {
    const diagramBytes = gzipSize(Buffer.from(match[0]));
    const diagramNodes = (match[0].match(/<[a-z][^>]*>/gi) ?? []).length;
    maxDiagramGzipBytes = Math.max(maxDiagramGzipBytes, diagramBytes);
    maxDiagramNodes = Math.max(maxDiagramNodes, diagramNodes);
    if (diagramBytes > 6_000)
      failures.push(`Project diagram exceeds 6 KB gzip in ${file}: ${diagramBytes}`);
    if (diagramNodes > 320)
      failures.push(`Project diagram exceeds 320 nodes in ${file}: ${diagramNodes}`);
  }

  const runtimeTags = html.match(/<(?:script|link|img|iframe|source)\b[^>]*>/g) ?? [];
  for (const tag of runtimeTags) {
    const isRuntimeAsset =
      /^<script\b/i.test(tag) ||
      /^<(?:img|iframe|source)\b/i.test(tag) ||
      (/^<link\b/i.test(tag) && /rel=["']stylesheet["']/i.test(tag));
    const remote = tag.match(/(?:src|href)=["'](https?:\/\/[^"']+)/i);
    const remoteUrl = remote?.[1];
    if (!isRuntimeAsset || !remoteUrl) continue;
    const url = new URL(remoteUrl);
    if (url.hostname !== productionHostname) thirdPartyRequests += 1;
  }
}

if (thirdPartyRequests > 0)
  failures.push(`Unexpected third-party runtime assets: ${thirdPartyRequests}`);

console.log(
  JSON.stringify(
    {
      cssGzipBytes: maxCssBytes,
      builtCssGzipBytes: builtCssBytes,
      cssByRoute,
      inspectorGzipBytes: inspectorBytes,
      signalToyGzipBytes: signalToyBytes,
      diagramInspectorGzipBytes: diagramInspectorBytes,
      fontBytes,
      maxInlineGzipBytes: maxInlineBytes,
      maxDiagramGzipBytes,
      maxDiagramNodes,
      thirdPartyRequests,
    },
    null,
    2,
  ),
);

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
