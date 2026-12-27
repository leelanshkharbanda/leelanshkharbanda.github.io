# Leelansh Kharbanda — Portfolio

Personal project showcase spanning digital circuits, computer architecture, signal processing, and local-first software. The live site is an evidence-led engineering field book: a common visual identity, original project exhibits, and direct access to project details and evidence.

**Live:** https://leelanshkharbanda.github.io/

## Stack

- Astro 7 static multipage site
- Native HTML/SVG for the Chronos-DSP Trace Inspector, with a small route-local TypeScript controller
- TypeScript, Zod-validated Markdown content, and Vitest
- Playwright + Axe for cross-browser and accessibility checks
- Self-hosted variable fonts and original SVG/Canvas visuals

## Local development

Requires Node.js 24.

```bash
npm ci
npm run dev
```

Open the local URL printed by Astro.

## Commands

```bash
npm run check          # Astro and TypeScript diagnostics
npm test               # Unit tests
npm run build          # Checks, tests, and static build to dist/
npm run preview        # Preview the production build
npm run verify         # Formatting, build, budgets, HTML, and Playwright
```

For end-to-end tests, install the Playwright browsers first:

```bash
npx playwright install
npm run test:e2e
```

## Content

- `src/content/projects/` — project case studies and facts
- `src/data/` — site facts, curation, schema, and labels
- `src/pages/` — Home, Work, About, résumé, and case-study routes
- `src/components/` — cards, diagrams, SignalToy, and shared UI
- `src/components/TraceInspector.astro` and `src/scripts/trace-native.ts` — readable, static instrument plus optional interaction
- `src/styles/` — global, Playground, and dithering styles
- `public/` — fonts, favicon, and social artwork

Project drafts default to hidden. Public project claims link to evidence; private coursework may instead include an explicit source note and original aggregate illustrations. Do not upload course submissions, solutions, netlists, notebooks, or recordings.

The semester fieldnotes connect the homepage to the CMOS, FSM, and speaker-verification case studies. On MoE Memory Wall, the policy comparison holds the workload and cache budget constant; the displayed numbers come from the linked simulation results, not a physical GPU benchmark.

The downloadable one-page résumé is generated from the same public HTML as `/resume/`. After changing the résumé, run `npm run build` and `npm run preview`, then in another terminal run:

```bash
node scripts/generate-resume-pdf.mjs http://localhost:4321/
npm run build
```

Pass the actual preview port if different. The résumé tests check the generated PDF against the article and its links.

If the coursework case pages are not yet live, generate a separate shareable copy with those three project titles rendered as plain text. The same HTML, print styles, and facts are used; the bundled website PDF is not changed. Supply a new absolute output path:

```bash
node scripts/generate-resume-pdf.mjs http://localhost:4321/ --standalone-output /tmp/engineering-resume.pdf
```

Project share images use reviewed copy in `src/data/project-social.ts`, rather than automatically turning a card metric into a claim. Keep simulation, development, prototype, and earlier-study qualifiers in the image. The local generator reuses the original project stickers, self-hosted Bricolage font, and locked Astro/Sharp dependencies; it produces the 1200×630 case images and LK favicon offline.

After editing social copy, a coursework result used on a share card, or sticker artwork, run:

```bash
npm run social:generate
npm run social:source
npm run build
npm run social:static
```

Commit the generated images and `scripts/social-card-manifest.json` together. `npm run verify` checks the vector-source and committed-file digests without rasterizing new images. The optional `npm run social:check` also compares newly rendered image bytes on the same local rendering setup.

The central content is framed for a square share-thumbnail crop. The regular build uses the checked-in optimized images, so site visitors never load the image-generation tools.

## Deployment

Pushes to `main` trigger `.github/workflows/deploy.yml`. The workflow builds the Astro site and deploys `dist/` directly to GitHub Pages. Set `SITE_URL` to override the default production origin.
