# Try the work, then get back to where you were

Reproduction: static production build at `e1aa33e973c06b4e246bfc1d30df41c5c77642a2`. The images are the actual local site in Chromium, not mockups. Phone screenshots use a 390px emulated viewport, not a physical handset.

### One bit changes what executes

The [RISC-V simulator case](/src/content/projects/riscv-simulator.md) now has two authentic replayable traces. With x5=0, BEQ skips x6’s instruction and x7 ends at 1. With x5=1, x6 becomes 7 and x7 ends at 8. Both captures were produced by the [pinned assembler and simulator](https://github.com/leelanshkharbanda/RISC-V-Assembler-and-Simulator/tree/292f7250a2f23ae9c04adc42462039ed3b7642df), not a web CPU or a timing model. The original encoding diagram remains available. Native radio controls work without JavaScript.

| x5 = 0 | x5 = 1 |
| --- | --- |
| ![Branch jumps over ADDI; x7 ends at 1](riscv-0-desktop.webp) | ![Branch falls through ADDI; x7 ends at 8](riscv-1-desktop.webp) |

[See the phone without JavaScript](riscv-nojs-phone.webp).

### A related project is a detour, not a dead end

From Selected work, choose the CMOS layout question. Read its result and follow the related logic project. “Selected work” returns you to the exact original question, focused. The Work index likewise retains your filter/view, and résumé-origin visits return to the actual original result even when the second project is not on the résumé.

| Choose a question | At its evidence | Related case | Back at the question |
| --- | --- | --- | --- |
| ![Lab questions](origin-home-phone.webp) | ![CMOS proof](origin-proof-phone.webp) | ![Related FSM project](origin-related-proof-phone.webp) | ![Original focused question](origin-return-phone.webp) |

### Search for the work, not its title

Try **FFT**, **speaker noise**, **VLSI design flow**, **digital VLSI**, **timing**, **PMU**, or **memory prefetch**. FFT opens the actual FPGA/ARM résumé row, not a generic DSP project. Unrelated queries do not invent a result.

[Actual phone search for FFT](search-fft-phone.webp)

### Art should survive reduced motion

The About snapshot retains its proportions rather than cropping the illustration when motion is off. The Home chip still has its original eyes, interaction and artwork.

| Previous, reduced motion | Current, reduced motion |
| --- | --- |
| ![Previously clipped art](r1-reduced-about-phone.webp) | ![Visible chip on the same phone viewport](reduced-about-phone.webp) |

### Wording and verification

- [HPC-Boost’s earlier 45-binary experiment](https://github.com/leelanshkharbanda/HPC_Boost/blob/f50638bd2ac2a3bdb63a7e50670c30f001f71e79/hpc_boost_v2/experiments/exp5_recommender/RESULTS.md): keep the measured deployable F1, the post-hoc fixed comparator and the later paper separate.
- [Chronos v3.2.0](https://github.com/leelanshkharbanda/Chronos-DSP/blob/148ab62f8eb66c07851dfb7dd42e1788e85e9267/README.md) and the [earlier successful test run](https://github.com/leelanshkharbanda/Chronos-DSP/actions/runs/45619704945) are dated independently. [Modulation Studio’s test job](https://github.com/leelanshkharbanda/Modulation-Studio/actions/runs/45619690872/job/139224212090) passed; the entire deployment workflow did not. RISC-V allocates 128 KiB but exports only the 128-byte final memory window.
- Static build: 17 pages, no Astro diagnostics, 68 unit tests, HTML validation, and the existing 30,000-byte per-route gzip CSS budget. Home measures 28,452 B after scoping the signal-inspector stylesheet. No site-wide speed claim.
- No private coursework attachments, tracking, new hosted services or deployment. Full site navigation works without a command console; the FFT detail has an ordinary résumé anchor.
