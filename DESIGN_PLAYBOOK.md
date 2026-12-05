# Design playbook — what this campaign shipped

Every pattern here is implemented in this repository and proven by the checks in
`npm run verify` and `tools/visual_verify.mjs`. The numbers are the ones the
checks measured, not targets.

## Interaction primitives

### Dependency illumination (diagrams)

`src/scripts/diagram-instrument.ts`, `src/styles/diagrams/instrument.css`

Pointing at a node lights the connectors that touch it and the nodes they reach.
Pointing at a connector lights it and both endpoints. The lit set is computed
from the `data-from`/`data-to` attributes already on every connector, so no
diagram needs its own wiring.

- Emphasis is colour and opacity only: `stroke: var(--signal)` on lit parts and
  `opacity: 0.35` on the rest. A wider stroke would grow an SVG shape's
  bounding box and register as a layout shift, which is what the previous pass
  measured at 0.06px.
- Labels carry `pointer-events: none`, so a node stays reachable where its label
  sits over it.
- The travelling pulse is a `stroke-opacity` cycle per connector, staggered by
  `--instrument-delay`, and runs only under
  `@media (prefers-reduced-motion: no-preference)` and
  `html:not([data-motion='reduced'])`.

### Scroll progress ruler and stage rail (case studies)

`src/scripts/case-study-progress.ts`, `src/styles/global.css`

- The ruler is a 3px bar scaled with `transform: scaleX()`, driven by one
  `requestAnimationFrame` per scroll frame.
- The rail marks the section in view with `aria-current="true"` from a 35%
  viewport mark.
- The rail only takes a sidebar column from `1280px`, so `case-hero` and the case
  body keep their single-column geometry below that.

### Hero entry choreography

`src/styles/home/hero-entry.css`

- The kicker, each headline line, the intro and the callout wipe in once on load
  with `clip-path: inset(0 0 100% 0)` → `inset(0)`, on
  `cubic-bezier(0.16, 1, 0.3, 1)` at 560ms and a 45ms stagger.
- Only clipping animates. A `translateY` start was measured at 0.037 CLS because
  moving an element after first paint is a layout shift even as a transform.
- Controls and diagrams are never clipped, so nothing is unclickable while the
  type settles.

## Type and colour

- `@font-face` for Bricolage Grotesque declares only `font-weight: 650`, the
  weight the display face uses, so the browser never synthesises a second one.
- Bricolage Grotesque is preloaded alongside Source Sans 3. Without the preload
  the case-study headline reflowed after first paint for 0.032 CLS.
- Footer links rest at `--dark-secondary` and hover to `--play-green`. Because
  the links row sits in the footer grid, the resting colour is declared on that
  row rather than inherited from a parent.

## Verification

- `tools/visual_verify.mjs` builds the site, serves it, and checks `/`,
  `/work/`, two case studies at `1440x900` and `1280x800` for console and page
  errors, horizontal overflow, diagram `data-node`/`data-connector` geometry,
  `CLS <= 0.02` and frame p95 during scroll and card hover.
- `tests/e2e/diagram-instrument.spec.ts` proves the dependency illumination,
  the lit-connector filtering and the reduced-motion fallback.
- `npm run verify` runs formatting, build, budgets, HTML validation and the
  Playwright suite in Chromium, Firefox and WebKit.

## Where the reference came from

The patterns above were designed against this project's own primitives and its
measured browser behaviour. No external award site was copied in this campaign, so
no external source is cited here.
