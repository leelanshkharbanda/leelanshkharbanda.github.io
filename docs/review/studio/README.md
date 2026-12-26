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

### Get in touch without a detour

| Before | Candidate |
| --- | --- |
| ![Original phone contact area, with a misleading campus link partly out of view](contact-before.webp) | ![Contact area with the correct internal Profile destination and all four destinations fully visible](contact-after.webp) |

In the settled 390×664 test, the footer is 565 rather than 733 CSS pixels high. All four destinations fit at 174×83 pixels; both utility controls are visible without a further scroll. The compact layout becomes one column again if two comfortable columns no longer fit. The mobile menu keeps its native fallback, closes on an outside tap, and returns focus to its trigger on Escape. Copy email keeps the action label until there is an actual copy result.

The static-first Home was tested against a deliberately delayed font and ordinary Back/return, not just a screenshot after everything loaded. The trip back to the channel sketch now lands at that sketch, whereas scrolling between sections *on the same page* retains its normal motion. Reduced-motion users can read the same results and operate the controls without depending on an animation.

**Implementation tradeoffs.** The native DSP controller costs about 129 more lines than its previous component, but eliminates the optional React renderer and keeps native/static controls. The field-sheet cleanup removed 307 superseded CSS lines; 19 matched desktop/mobile, contrast and no-JavaScript configurations had the same measured geometry and controls before/after that cleanup. Keeping hidden Cards markup is intentional: a tested template saved no meaningful transfer and broke a nested control. Loading Work's optional motion chunk on actual intent instead saved about 8.8 KB compressed on cold Index without holding up a click. None of these figures is a human timing study.

### Follow the evidence, then get back to the same place

[Watch the phone walkthrough (6.56-second MP4)](phone-journey.mp4). An actual 390 × 844 browser opens the Strong Multipath sketch, follows it into the receiver trace, chooses the CFO stage, reopens that same share URL in a fresh context and returns to the original named sketch. Recorded from `ff8bc67`; no soundtrack or synthetic transition. The companion [field-sheet comparison](dsp-field-sheets.webp) shows the matching controls and source explanation.

### A bookmark should open in the view it names

| Before: the first populated frame of a Cards bookmark shows Index | After: the first populated frame shows Cards |
| --- | --- |
| ![Phone compositor capture showing the Work index even though the bookmark requested cards](work-first-paint-before.png) | ![Phone compositor capture showing the requested cards on first project paint](work-first-paint-after.png) |

This was an actual wrong-layout flash, not an argument for animating the view switch faster. The selected control and list are now settled before the first project renders. With JavaScript disabled, the index still shows every project.

### Give the desktop note somewhere to open

| Before | After |
| --- | --- |
| ![Desktop Home before: the raised project note overlaps the primary action rail](home-ledger-before.webp) | ![Desktop Home after: the same note opens without covering either action](home-ledger-after.webp) |

The ticket still opens on hover and keyboard focus. A small reserved area only on the four-column desktop layout keeps it off the buttons: on the sampled 1440px viewport the worst overlap across the three notes went from roughly 28px to 6px clear of the transformed buttons. The hero gained 9.4px at this width; the 1024px and 390px layouts did not change. Verified the chip, Selected work and About me separately rather than inferring clickability from a screenshot.

**Review, not release.** The personal website isn't deployed by opening this PR. Some cases, including the three coursework pages, will not exist at the live domain until a future authorized merge/deployment.
