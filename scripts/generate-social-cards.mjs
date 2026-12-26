import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { getProjectDatum, projectOrder } from '../src/data/curation.ts';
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

const INK = '#1d1e19';
const PAPER = '#f6f2e7';
const LIME = '#dfff68';
const LILAC = '#d9c9ff';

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

function identity(x, y, size) {
  const r = size / 2;
  return `<circle cx="${x + r + 2}" cy="${y + r + 2}" r="${r - 2}" fill="${INK}"/>
  <circle cx="${x + r}" cy="${y + r}" r="${r - 2}" fill="${LIME}" stroke="${INK}" stroke-width="${size * 0.045}"/>
  ${text('LK', x + r, y + r + size * 0.16, size * 0.44, INK, size * 0.7, true)}`;
}

function svg(body, width = 1200, height = 630) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
}

// All essential type sits between x=285 and x=915: the center-square crop of
// the wide image. Large type carries the case/result/evidence scope at phone size.
function cardImage(slug, card) {
  return svg(`<defs><pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#b9b3a4" opacity=".48"/></pattern></defs>
  <rect width="1200" height="630" fill="${PAPER}"/>
  <rect width="1200" height="630" fill="url(#dots)"/>
  <rect x="252" y="83" width="696" height="491" rx="24" fill="${LILAC}" stroke="${INK}" stroke-width="3" transform="rotate(-2 600 329)"/>
  <rect x="270" y="74" width="680" height="496" rx="23" fill="${INK}"/>
  <rect x="261" y="65" width="680" height="496" rx="23" fill="${PAPER}" stroke="${INK}" stroke-width="3"/>
  <rect x="261" y="65" width="680" height="55" rx="20" fill="${card.color}"/>
  <path d="M262 120H940" stroke="${INK}" stroke-width="2"/>
  ${sticker(slug, 36, 192, 227)}
  ${identity(1042, 72, 85)}
  ${text(getProjectDatum(slug) + ' · ' + card.badge, 296, 105, 30, INK, 610)}
  ${text(card.title[0], 296, 206, 83, INK, 608)}
  ${text(card.title[1], 296, 284, 83, INK, 608)}
  <rect x="287" y="309" width="630" height="204" rx="13" fill="${INK}"/>
  ${text(card.result, 303, 402, 94, LIME, 595)}
  ${text(card.qualifier, 303, 454, 43, PAPER, 595)}
  ${text(card.detail, 303, 494, 34, PAPER, 595)}
  ${text('Leelansh Kharbanda · IIIT Delhi', 298, 544, 27, INK, 606)}`);
}

function favicon() {
  return svg(
    `<title>Leelansh Kharbanda</title><circle cx="32" cy="32" r="29.5" fill="${LIME}" stroke="${INK}" stroke-width="3.5"/>${text('LK', 32, 45, 43, INK, 49, true)}`,
    64,
    64,
  );
}

/**
 * Bind the SVG (including its actual glyphs/illustration and render options)
 * to the generated public file. Source-only mode is read-only and does not
 * depend on reproducing the same raster encoding on another platform.
 */
async function emit(relativePath, source, rasterize = false) {
  const file = join(root, relativePath);
  const sourceSha256 = sha256(source + (rasterize ? '\n' + JSON.stringify(pngOptions) : ''));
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
      const rendered = rasterize
        ? await sharp(Buffer.from(source)).png(pngOptions).toBuffer()
        : Buffer.from(source);
      if (!rendered.equals(buffer)) {
        throw new Error(`Stale generated image: ${relativePath}. Run npm run social:generate.`);
      }
    }
  } else {
    buffer = rasterize
      ? await sharp(Buffer.from(source)).png(pngOptions).toBuffer()
      : Buffer.from(source);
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
await emit('public/favicon.svg', favicon() + '\n');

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
  `${checking ? 'Verified' : 'Generated'} ${projectOrder.length} project share images and favicon${checkSource ? ' from source and committed-file digests (no rasterization)' : ''}.`,
);
