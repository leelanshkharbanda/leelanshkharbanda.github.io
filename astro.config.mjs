import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

const siteUrl = process.env.SITE_URL ?? 'https://leelanshkharbanda.github.io';

if (!URL.canParse(siteUrl) || new URL(siteUrl).protocol !== 'https:') {
  throw new Error('SITE_URL must be a valid HTTPS origin.');
}

export default defineConfig({
  site: new URL(siteUrl).origin,
  output: 'static',
  trailingSlash: 'always',
  integrations: [react(), sitemap()],
  vite: {
    build: {
      // Keep route-specific styles off unrelated pages. The budget checks each built route.
      cssCodeSplit: true,
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.endsWith('/src/scripts/diagram-inspector.ts')) {
              return 'diagram-inspector';
            }
            if (id.includes('astro/dist/transitions')) {
              return 'astro-router';
            }
          },
        },
      },
    },
  },
});
