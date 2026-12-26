# Hardware field notes — portfolio review

This update makes the connection between electronics, computer architecture, and software visible without replacing the existing visual identity.

## Before and after

- [Before](./home-before.webp): nine projects, with a broad introduction to CPU performance, apps, and media.
- [After](./home-after.webp): twelve projects and a clearer code-to-silicon focus. The existing chip companion and playful paper layout remain.
- [Lab bench index](./lab-index.webp): three individual coursework case studies have their own direct entry points, each framed around an engineering question instead of a list of tools.

## Evidence and design decisions

| Case study | What the evidence explains |
| --- | --- |
| [65 nm standard cells](./cell-evidence.webp) | The inverter’s average simulated delay changes from 43.7 to 45.2 ps after extraction. The XOR’s worst post-layout delay is 121.8 ps against a 150 ps target. The figure keeps those two comparisons on separate scales. |
| [FSM encoding](./encoding-phone.webp) | The same controller yields 63 versus 84 generic synthesis cells for Gray versus one-hot encoding. The mobile figure uses proportional tiles and makes the distinction from physical silicon area explicit. |
| [Speaker verification](./speaker-evaluation.webp) | Clean development equal error rate is 3.06%; adding noise to the probe raises it to 42.63% at 0 dB SNR. The plot separates the clean control and makes the deterioration visible. |
| [MoE prefetch comparison](./policy-comparison.webp) | For the reported TinyMoE prose simulation, compare total decode time and time waiting for weights under three policies. The display retains the weaker synthetic Mixtral-calibrated result and the uniform-routing caveat rather than presenting a universal speedup. |

[Keyboard demonstration](./policy-keys.webm) shows the MoE comparison switching between its three policies. The chart keeps all three rows visible while changing the selection and explanation.

The coursework figures report simulated or evaluated results under their stated conditions; they are not fabricated-silicon measurements, general model benchmarks, or redistributed assignment solutions. The screenshots and recording show the portfolio interface only.

[Watch the filtered Work journey](./work-return.mp4): VLSI / ARCH → Index → CMOS case → Back. The original filter, layout, focused project, and position return together.
