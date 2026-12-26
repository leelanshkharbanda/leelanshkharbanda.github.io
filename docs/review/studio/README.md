# Same desk, clearer instruments

The Home chip is still the greeting. The parts that changed are the chores: deciphering a result, finding the right control on a phone, getting back to where you were and knowing which result a bookmark actually identifies.

[Matched Chronos controls and figures](dsp-field-sheets.webp) · [matched CMOS evidence](cmos-field-sheets.webp)

These are browser renders, not design composites proposed as working screens. Each sheet labels its paired native captures. The field-sheet source at capture was 8cec6d6, integrated in a7b716e; the data, method notes, ordinary reading and project links survived the change.

| Problem observed | Decision and evidence |
| --- | --- |
| The whole DSP explanation looked like a control panel. | Put the explanation back on paper; keep the instrument dark. In the 390px phone comparison controls grew from 298px to 348px wide. The three presets fit in a row, and the interactive label improves from 2.42:1 to 6.19:1 contrast. |
| A familiar greeting could disappear while you were already reading. | Render the text visibly from the beginning. Keep the hand-drawn first-visit welcome, not a re-run of the headline on Back. A controlled font-delay / navigation check reproduced blank headline frames before; normal, delayed-font and reduced-motion candidates all kept the heading visible. |
| A useful note sent you back to a generic index. | Home engineering notes, About reading paths and the named channel sketch can now return a reader to the originating link and selected sketch preset. Hand-dragged custom coordinates are not claimed to be shareable. |
| A single optional DSP widget pulled in a framework renderer. | Retain real keyboard/hover/pin, four stages, three presets and a readable static table with native controls. In a matched instrument navigation the relevant compressed script resources dropped from 74,911 to 4,693 bytes; that is not a claim about device latency. |
| The résumé had to work in two places. | The website PDF links to its new local case pages. The separately generated personal standalone variant retains the same contents and removes only the three project links that are not yet live. Research and group work remain attributed, simulations explicitly labeled, and the evidence links pin the source rows. |

**Review, not release.** The personal website isn't deployed by opening this PR. Some cases, including the three coursework pages, will not exist at the live domain until a future authorized merge/deployment.
