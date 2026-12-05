# Design playbook

Values below were read from live computed styles in this session, in the chat's browser, at a 1280 by 800 desktop viewport. Nothing here is copied from memory. Each entry names the page it came from and what it changed in this repository.

## Sources read

- https://linear.app. Call to action transition on the sign up link was `border 0.16s cubic-bezier(0.25, 0.46, 0.45, 0.94)` plus the same curve on background, colour, box shadow, opacity, filter and transform. The sticky header ran the same curve at `0.1s`. Heading at 64px carried `letter-spacing: -1.408px`.
- https://www.vercel.com. Heading at 64px carried `letter-spacing: -3.84px` and `font-weight: 400`.
- https://www.dennissnellenberg.com. Headline lines are separate `span`s inside clipping parents, each carrying an inline `transform: matrix(...)` with a negative horizontal offset under a `transition: all`, so the reveal is driven per line rather than per block.
- https://rauno.me. Body in a custom family at 16px. Entry animation on links ran `index_fadeFrames 0.35s`.
- https://teenage.engineering. Black canvas, `font-weight: 100` on navigation, type at 16px/24px, hairline separators built from pseudo elements rather than borders.
- https://emilkowalski.ski. Off white canvas at `#fdfdfc`, single column, 16px/24px body.

## The rules this repository now follows

**One reveal curve.** `cubic-bezier(0.16, 1, 0.3, 1)` for entries, `cubic-bezier(0.25, 0.46, 0.45, 0.94)` for colour and small state changes, as Linear ships. No `ease` keyword on an interaction that carries judgement.

**Durations hold their class.** 160ms for colour, 220 to 320ms for small transform, 720 to 960ms for a masked line or a rule that draws. A 40ms tween reads as a mistake, not as restraint.

**Masked lines, not fades.** A display line enters inside a clipping parent, translated by more than its own height, as Dennis Snellenberg does. Opacity alone is invisible in a screenshot and reads as timidity.

**Rules draw with the scroll, not with a timer.** Section rules use `animation-timeline: view()` under `@supports`, with the visible state as the base so a browser without scroll timelines shows a finished rule.

**Instruments answer the pointer.** The diagram HUD tracks the pointer through `requestAnimationFrame` and writes custom properties, so paint stays on the compositor. It snaps its readout to the nearest node inside 40px.

**Telemetry shows real numbers.** Node and connector counts in the card bar are counted from the DOM at run time. No invented latency figures.

## Anti timidity rule

An interaction earns its place only when a person notices it without being told. Two pixel movement, four percent opacity and one frame of transition are rejected. Every added interaction is one of these.

- A masked line reveal of full glyph height.
- A crosshair with a live readout.
- A rule that draws itself as the reading position arrives.
- A copy action with a confirmation state.
- A hard shadow that lifts or settles.

## Where it landed

- `src/styles/polish.css` owns the additions.
- `src/components/Footer.astro` is the closing band.
- `src/scripts/diagram-hud.ts` is the pointer instrument.
- `src/scripts/page-reading.ts` is the reading gauge and the stage tab.
- `tools/visual_verify.mjs` is the check that these claims still hold.
