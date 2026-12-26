# A shorter path to the work

This pass started with a reader’s question: if a résumé or an index makes an engineering claim, how quickly can someone inspect the test behind it and get back to what they were doing?

## What changed in the prototypes

| Surface | Before | What we tried | Decision |
| --- | --- | --- | --- |
| Work | On a 390 × 664 CSS-pixel viewport the first project title started at y=1,108. The large shuffle deck changed labels, not results. | A real question deck made “Compare policies” available at y=451 but still put the first project at y=923. A compact index showed the first row at y=341. | Lead with real projects. Keep a direct link to one experiment, and keep Cards available rather than forcing everyone to browse the same way. |
| Case studies | A row of specifications and general links appeared before the experiment the visitor had come to inspect. | Put a case-specific action beside the short introduction. The MoE comparison link moved from y=921 to y=476 in the phone prototype; the CMOS evidence link moved from y=679 to y=428. | Make the primary link tell the reader exactly what it opens. Preserve full source links, credit and test conditions. |
| Web résumé | The project title led away to another introduction. The browser restored scroll position but not project focus, and the case’s return link said Work. | A full inline chart displaced the next row by 1,096 px on phone. A modal kept the page still, but needed 433 px of internal scrolling to see the limit. A compact inline note showed both the measured result and its limit without scrolling. | Let a single result open in place. Leave every summary visible, give the full case a direct evidence link, and take readers back to the row they started from. Keep the one-page PDF separate from these web controls. |

These are reproducible browser walkthroughs of named tasks, not a user study, a reading-speed benchmark, or evidence of recruiter preference. Y coordinates above describe the controlled prototypes, not every viewport or browser.

## Captures from the real routes

Old is `e5d626f`, new is `ffb225f`. Both builds are the production static site with matching viewport settings, not mocks or dev-server overlays.

| Try this | Before | After |
| --- | --- | --- |
| Find a project on a 390 × 664 phone | [Work, old](v1-work-phone.webp) | [Work, new](v2-work-phone.webp) |
| Browse the catalogue on desktop | [Work, old](v1-work-desktop.webp) | [Work, new](v2-work-desktop.webp) |
| Tap **Selected work** on Home | [Old destination](v1-home-selected-phone.webp) | [All three lab questions now fit](v2-home-selected-phone.webp) |
| Tap the layout question | [Old case introduction](v1-after-layout-click-phone.webp) | [Actual measured delays](v2-after-layout-click-phone.webp) |
| Inspect the résumé’s simulated speedup | — | [Phone](v2-resume-inline-proof-phone.webp) · [Desktop](v2-resume-inline-proof-desktop.webp) · [7.68 s keyboard journey](resume-route.mp4) |

On the phone, the Work controls moved from y=736 to y=306; the first view now contains one complete project row instead of zero project titles. On the same phone, the three lab questions are visible from y=301 to 653 after **Selected work**. The linked CMOS figure heading moves from well below the fold (y=871) to y=131. Positions are CSS pixels from the top of each recorded viewport.

Four résumé results can be inspected in place. With JavaScript off the same cues are ordinary deep links. PDF output is intentionally unchanged from the previous round, including if a note is open at print time: one A4 or US Letter page, no web controls. Speaker verification now prints the change from clean error rate in **percentage points**; a mandatory tap-by-tap SNR selector was tried and discarded because it hid the comparisons.

No usability study, physical-device measurement or claim of recruiter preference is implied.
