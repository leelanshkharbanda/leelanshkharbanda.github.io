import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { getProjectDatum, projectOrder } from '../src/data/curation.ts';
import { blueMark } from '../src/data/blue-mark.ts';
import { projectSocialCards } from '../src/data/project-social.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'public/og');
const checkPixels = process.argv.includes('--check');
const checkSource = process.argv.includes('--check-source');
const checking = checkPixels || checkSource;
const manifestPath = join(root, 'scripts/social-card-manifest.json');
const expected = checking ? JSON.parse(await readFile(manifestPath, 'utf8')) : null;
const assets = {};
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const pngOptions = { compressionLevel: 9, palette: true, colours: 256, dither: 0 };
// Source verification never loads the native rasterizer. It compares the
// deterministic SVG input and the committed file, not a newly rasterized PNG.
const sharp = checkSource ? null : (await import('sharp')).default;
if (checkPixels && checkSource) throw new Error('Choose --check or --check-source.');
if (checking && expected?.schemaVersion !== 1) throw new Error('Unknown social manifest version.');

// Astro already locks and uses this WOFF2 parser. Resolve through Astro so the
// build works even if npm nests it instead of hoisting it. Nothing reaches the browser.
const require = createRequire(import.meta.url);
const astroRequire = createRequire(require.resolve('astro/package.json'));
const { create } = await import(pathToFileURL(astroRequire.resolve('fontkitten')).href);
const font = create(await readFile(join(root, 'public/fonts/bricolage-grotesque-latin.woff2')));
const stickers = await readFile(join(root, 'src/components/ProjectSticker.astro'), 'utf8');

const INK = '#182844';
const PAPER = '#fbf9ef';
const LIME = '#e1ff75';
const BLUE = '#2444c4';

function glyphs(value) {
  let width = 0;
  const paths = [];
  for (const char of value) {
    if (char === '→') {
      paths.push(
        `<path d="M80 300H620M440 480L640 300L440 120" fill="none" stroke="currentColor" stroke-width="75" stroke-linecap="round" stroke-linejoin="round" transform="translate(${width} 0)"/>`,
      );
      width += 740;
      continue;
    }
    const code = char.codePointAt(0);
    if (!font.hasGlyphForCodePoint(code)) throw new Error(`Font lacks glyph: ${char}`);
    const glyph = font.glyphForCodePoint(code);
    if (char !== ' ') {
      paths.push(`<path d="${glyph.path.toSVG()}" transform="translate(${width} 0)"/>`);
    }
    width += glyph.advanceWidth - 12;
  }
  return { width, paths: paths.join('') };
}

function text(value, x, y, size, fill = INK, maxWidth = Infinity, centered = false) {
  const shape = glyphs(value);
  const scale = Math.min(size / font.unitsPerEm, maxWidth / shape.width);
  const width = shape.width * scale;
  const left = centered ? x - width / 2 : x;
  return `<g fill="${fill}" color="${fill}" transform="translate(${left} ${y}) scale(${scale} ${-scale})">${shape.paths}</g>`;
}

/** Use the original, route-specific static artwork, not a recreated stock graphic. */
function sticker(slug, x, y, size) {
  const start = stickers.indexOf(`{knownId === '${slug}' && (`);
  const end = stickers.indexOf('\n    )}', start);
  if (start < 0 || end < 0) throw new Error(`Missing original sticker for ${slug}`);
  const graphic = stickers
    .slice(stickers.indexOf('<g', start), end)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  if (!graphic.startsWith('<g') || graphic.includes('{')) {
    throw new Error(`Sticker ${slug} is no longer static SVG; review the share template.`);
  }
  return `<g transform="translate(${x} ${y}) scale(${size / 88})">${graphic}</g>`;
}

// Use the very same optical outlines the visitor sees in the site navigation.
function identity(x, y, size) {
  return `<svg x="${x}" y="${y}" width="${size}" height="${(size * 56) / 78}" viewBox="${blueMark.viewBox}"><path d="${blueMark.letterPath}" fill="${PAPER}"/><path d="${blueMark.terminalPath}" fill="${LIME}"/></svg>`;
}

function svg(body, width = 1200, height = 630) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

// Keep every essential word in x=285..915 for centered square crops;
// the book spine and original project drawing are optional at narrow previews.
function sheetRail() {
  return `<rect width="1200" height="630" fill="${PAPER}"/>
  <rect width="214" height="630" fill="${BLUE}"/>
  ${identity(41, 45, 120)}
  <path d="M42 493h116m-116 18h76m-76 18h42" fill="none" stroke="#aebcff" stroke-width="3"/>
  <path d="M42 590h126" stroke="${LIME}" stroke-width="8"/>`;
}
function cardImage(slug, card) {
  return svg(`${sheetRail()}
  ${text(getProjectDatum(slug) + ' / ' + card.badge, 316, 85, 31, BLUE, 562)}
  ${text(card.title[0], 312, 188, 86, INK, 578)}
  ${text(card.title[1], 312, 273, 86, INK, 578)}
  <path d="M315 319h781" stroke="${BLUE}" stroke-width="3"/>
  <rect x="315" y="356" width="8" height="68" fill="${BLUE}"/>
  ${text(card.result, 340, 425, 90, INK, 549)}
  ${text(card.qualifier, 315, 485, 39, INK, 574)}
  ${text(card.detail, 315, 531, 33, INK, 574)}
  ${text('Leelansh Kharbanda · IIIT Delhi', 315, 589, 26, BLUE, 574)}
  ${sticker(slug, 949, 105, 205)}`);
}

function homepageImage() {
  // The same direct and reflected paths as the actual landing-page channel sketch;
  // an illustration, not simulated or measured power.
  return svg(`${sheetRail()}
  ${text('B.Tech ECE / IIIT Delhi', 315, 88, 32, BLUE, 574)}
  ${text('Leelansh', 310, 221, 130, INK, 580)}
  ${text('Kharbanda.', 310, 342, 130, INK, 580)}
  <path d="M315 385H1098" stroke="${BLUE}" stroke-width="3"/>
  ${text('Logic gates. Memory stalls.', 315, 461, 54, INK, 574)}
  ${text('Signals in between.', 315, 519, 51, INK, 574)}
  ${text('leelanshkharbanda.github.io', 315, 592, 29, BLUE, 574)}
  <g transform="translate(932 115)">
    <rect width="222" height="196" rx="3" fill="${INK}"/>
    <path d="M18 147h187" stroke="#9db0ea" stroke-width="2"/>
    <path d="m36 66 145 -19" fill="none" stroke="${LIME}" stroke-width="4"/>
    <path d="m36 66 70 81 75 -100" fill="none" stroke="#b2c2fa" stroke-width="3" stroke-dasharray="6 5"/>
    <circle cx="36" cy="66" r="6" fill="${LIME}"/><circle cx="181" cy="47" r="6" fill="${PAPER}"/>
    ${text('TX', 22, 99, 23, PAPER, 55)}${text('RX', 156, 80, 23, PAPER, 55)}
  </g>`);
}

// Current homepage identity. The transparent Desk Buddy is captured from
// the approved live component, with no browser UI or private page content.
function homepageFieldbookImage(chip) {
  return svg(`<defs>
    <linearGradient id="cobalt" x1="0" y1="0" x2="1" y2="0.24">
      <stop offset="0%" stop-color="#2444c4"/><stop offset="44%" stop-color="#2444c4"/>
      <stop offset="100%" stop-color="#1b36aa"/>
    </linearGradient>
    <radialGradient id="light" cx="77%" cy="43%" r="49%">
      <stop offset="0%" stop-color="#4c64d1"/><stop offset="100%" stop-color="#4c64d1" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#cobalt)"/>
  <rect width="1200" height="630" fill="url(#light)"/>
  ${identity(65, 54, 68)}
  ${text('B.Tech ECE · IIIT Delhi', 153, 90, 31, PAPER, 390)}
  ${text('Leelansh', 65, 256, 108, PAPER, 523)}
  ${text('Kharbanda.', 65, 355, 108, PAPER, 523)}
  <path d="M68 391 C178 382, 300 391, 425 382 S539 378, 580 382" stroke="${LIME}" stroke-width="12" stroke-linecap="round" fill="none"/>
  <image x="626" y="118" width="516" height="384.42" href="data:image/png;base64,${chip.toString('base64')}"/>`);
}

function favicon() {
  return svg(
    `<title>Leelansh Kharbanda</title><rect width="64" height="64" rx="10" fill="${BLUE}"/>${identity(4, 11.75, 57)}`,
    64,
    64,
  );
}

/**
 * Bind the SVG (including its actual glyphs/illustration and render options)
 * to the generated public file. Source-only mode is read-only and does not
 * depend on reproducing the same raster encoding on another platform.
 */
async function emit(
  relativePath,
  source,
  rasterize = false,
  iconSize = null,
  renderOptions = pngOptions,
) {
  const file = join(root, relativePath);
  const recipe = rasterize ? '\n' + JSON.stringify(renderOptions) : '';
  const sourceSha256 = sha256(source + recipe + (iconSize ? '\n' + JSON.stringify(iconSize) : ''));
  const render = async () => {
    if (!rasterize) return Buffer.from(source);
    const png = (size) =>
      sharp(Buffer.from(source)).resize(size, size).png(renderOptions).toBuffer();
    if (Array.isArray(iconSize)) {
      // Standard ICO directory, each entry points at a complete PNG. Keep
      // the default /favicon.ico available for browsers that do not use SVG.
      const frames = await Promise.all(iconSize.map(png));
      const header = Buffer.alloc(6 + 16 * frames.length);
      header.writeUInt16LE(1, 2);
      header.writeUInt16LE(frames.length, 4);
      let offset = header.length;
      frames.forEach((frame, i) => {
        const entry = 6 + i * 16;
        header[entry] = iconSize[i];
        header[entry + 1] = iconSize[i];
        header.writeUInt16LE(1, entry + 4);
        header.writeUInt16LE(32, entry + 6);
        header.writeUInt32LE(frame.length, entry + 8);
        header.writeUInt32LE(offset, entry + 12);
        offset += frame.length;
      });
      return Buffer.concat([header, ...frames]);
    }
    if (iconSize) return png(iconSize);
    return sharp(Buffer.from(source)).png(renderOptions).toBuffer();
  };
  let buffer;
  if (checking) {
    const record = expected.assets?.[relativePath];
    if (record?.sourceSha256 !== sourceSha256) {
      throw new Error(`Stale visual source: ${relativePath}. Run npm run social:generate.`);
    }
    buffer = await readFile(file);
    if (record.fileSha256 !== sha256(buffer)) {
      throw new Error(`Stale generated file: ${relativePath}. Run npm run social:generate.`);
    }
    if (checkPixels) {
      const rendered = await render();
      if (!rendered.equals(buffer)) {
        throw new Error(`Stale generated image: ${relativePath}. Run npm run social:generate.`);
      }
    }
  } else {
    buffer = await render();
    await writeFile(file, buffer);
  }
  assets[relativePath] = { sourceSha256, fileSha256: sha256(buffer) };
}

if (Object.keys(projectSocialCards).length !== projectOrder.length) {
  throw new Error('Every published project must have reviewed social card copy.');
}
if (!checking) await mkdir(out, { recursive: true });
for (const slug of projectOrder) {
  const card = projectSocialCards[slug];
  if (!card) throw new Error(`Missing social card: ${slug}`);
  await emit(`public/og/${slug}.png`, cardImage(slug, card), true);
}
await emit('public/og.svg', homepageImage() + '\n');
await emit('public/og.png', homepageImage(), true);
const deskBuddy = await readFile(join(root, 'src/assets/social-desk-buddy.png'));
await emit('public/og-fieldbook-v3.png', homepageFieldbookImage(deskBuddy), true, null, {
  compressionLevel: 9,
  palette: false,
});
const faviconSource = favicon() + '\n';
await emit('public/favicon.svg', faviconSource);
await emit('public/favicon-lk-v2.svg', faviconSource);
await emit('public/favicon.ico', faviconSource, true, [16, 32, 48]);
await emit('public/favicon.png', faviconSource, true, 32);
await emit('public/apple-touch-icon.png', faviconSource, true, 180);

if (checking) {
  const expectedPaths = Object.keys(expected.assets ?? {}).sort();
  if (JSON.stringify(Object.keys(assets).sort()) !== JSON.stringify(expectedPaths)) {
    throw new Error('Stale social manifest asset set. Run npm run social:generate.');
  }
} else {
  const sortedAssets = Object.fromEntries(
    Object.entries(assets).sort(([a], [b]) => a.localeCompare(b, 'en')),
  );
  await writeFile(
    manifestPath,
    JSON.stringify({ schemaVersion: 1, assets: sortedAssets }, null, 2) + '\n',
  );
}

console.log(
  `${checking ? 'Verified' : 'Generated'} ${projectOrder.length} project cards, homepage card and favicon${checkSource ? ' from source and committed-file digests (no rasterization)' : ''}.`,
);
