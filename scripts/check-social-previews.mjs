import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { projectOrder } from '../src/data/curation.ts';
import { defaultSocialPreview, getProjectSocialMetadata } from '../src/data/project-social.ts';

const origin = new URL(process.env.SITE_URL ?? 'https://leelanshkharbanda.github.io').origin;
const dist = join(process.cwd(), 'dist');
const defaultAlt = defaultSocialPreview.alt;

function decode(value) {
  return value.replace(/&(?:amp|quot|apos|lt|gt|#x[0-9a-f]+|#\d+);/gi, (entity) => {
    const key = entity.slice(1, -1);
    const named = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
    if (key.startsWith('#x')) return String.fromCodePoint(parseInt(key.slice(2), 16));
    if (key.startsWith('#')) return String.fromCodePoint(Number(key.slice(1)));
    return named[key] ?? entity;
  });
}

function readTags(html, name) {
  return [...html.matchAll(new RegExp('<' + name + '\\b[^>]*>', 'gi'))].map((tag) => {
    return Object.fromEntries(
      [...tag[0].matchAll(/([\w:-]+)="([^"]*)"/g)].map((match) => [match[1], decode(match[2])]),
    );
  });
}

const routes = [
  { route: '/', file: 'index.html' },
  { route: '/work/', file: 'work/index.html' },
  { route: '/about/', file: 'about/index.html' },
  { route: '/resume/', file: 'resume/index.html' },
  ...projectOrder.map((slug) => ({
    route: `/work/${slug}/`,
    file: `work/${slug}/index.html`,
    share: getProjectSocialMetadata(slug),
  })),
];

for (const { route, file, share } of routes) {
  const html = await readFile(join(dist, file), 'utf8');
  const metaTags = readTags(html, 'meta');
  const meta = (key, value) => metaTags.find((tag) => tag[key] === value)?.content;
  const canonical = readTags(html, 'link').find((tag) => tag.rel === 'canonical')?.href;
  const path = share?.image ?? defaultSocialPreview.image;
  const url = new URL(path, origin).href;
  const alt = share?.alt ?? defaultAlt;
  assert.equal(canonical, origin + route, route + ' canonical');
  assert.equal(meta('property', 'og:url'), origin + route, route + ' og:url');
  assert.equal(meta('property', 'og:image'), url, route + ' og:image');
  assert.equal(meta('property', 'og:image:alt'), alt, route + ' og:image:alt');
  assert.equal(meta('property', 'og:image:width'), '1200', route);
  assert.equal(meta('property', 'og:image:height'), '630', route);
  assert.equal(meta('name', 'twitter:image'), url, route + ' twitter:image');
  assert.equal(meta('name', 'twitter:image:alt'), alt, route + ' twitter:image:alt');
  const image = await readFile(join(dist, path.split('?')[0]));
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', route + ' PNG signature');
  assert.equal(image.readUInt32BE(16), 1200, route + ' actual image width');
  assert.equal(image.readUInt32BE(20), 630, route + ' actual image height');
  assert.ok(image.length <= 5_000_000, route + ' image must fit LinkedIn sharing limits');
}

const missing = await readFile(join(dist, '404.html'), 'utf8');
const missingMeta = readTags(missing, 'meta');
const missingValue = (key, value) => missingMeta.find((tag) => tag[key] === value)?.content;
assert.equal(
  readTags(missing, 'link').some((tag) => tag.rel === 'canonical'),
  false,
);
assert.equal(missingValue('property', 'og:url'), undefined);
assert.equal(missingValue('name', 'robots'), 'noindex');
assert.equal(missingValue('property', 'og:image'), origin + defaultSocialPreview.image);
assert.equal(missingValue('property', 'og:image:alt'), defaultAlt);
assert.equal(missingValue('name', 'twitter:image:alt'), defaultAlt);

console.log(
  `Verified canonical, image and alternative text metadata on all ${routes.length} indexed static routes and the noindex 404.`,
);
