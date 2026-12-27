/** One authored set of browse-only illustrations. The cases retain the original evidence. */
export const projectExhibits = {
  'hpc-boost': {
    alt: 'Illustrative selection of four of thirteen candidate PMU events into a four-counter budget.',
    caption: 'Four-counter subset selection · earlier PMU study.',
  },
  'moe-memory-wall': {
    alt: 'One predicted expert copied from an off-chip bank into a bounded HBM cache; tile counts are illustrative.',
    caption: 'One copy link into a bounded HBM cache · simulation.',
  },
  kladde: {
    alt: 'Original full violet Pocket Press app icon beside Bop, the blue plush companion with a black beret and ivory eyes, on a cream journal plate.',
    caption: 'Pocket Press + Bop · local-first encrypted records.',
  },
  'life-os': {
    alt: 'Local record cards feed recall and selection of a next action; feedback returns to the action selector.',
    caption: 'Context → recall → action · conceptual feedback loop.',
  },
  'chronos-dsp': {
    alt: 'Illustrated L-corridor propagation scene showing a transmitter, receiver and candidate signal routes.',
    caption: 'L-corridor propagation · simplified simulation scene.',
  },
  'modulation-studio': {
    alt: 'Illustrated signal instrument showing a baseband and modulated waveform, not measured hardware.',
    caption: 'Modulation workbench · illustrative waveforms.',
  },
  'cmos-standard-cells': {
    alt: 'Inverter schematic with average delay 43.7 ps before and 45.2 ps after extraction on the same 0–60 ps scale.',
    caption: '43.7 → 45.2 ps · same slow-corner simulation (1.08 V, 125 °C).',
  },
  'fsm-encoding': {
    alt: 'Same five-state controller with three Gray state flip-flops and five one-hot state flip-flops.',
    caption: '3 Gray vs 5 one-hot state flops · 63 vs 84 generic cells.',
  },
  'speaker-verification': {
    alt: 'Schematic microphone and probes: 3.06% raw development EER clean and 42.63% with 0 dB SNR synthetic probe noise.',
    caption: '3.06% → 42.63% development EER · synthetic probe noise.',
  },
  'riscv-simulator': {
    alt: 'ADDI x1, x0, 5 encodes as 0x00500093 and writes x1=5 in an RV32I functional trace.',
    caption: 'Example functional trace · no cycle timing.',
  },
  'university-erp': {
    alt: 'Admin, instructor and student access cards above separate auth_db and erp_db record drawers.',
    caption: 'Source architecture · separate auth and ERP schemas.',
  },
  tasveer: {
    alt: 'An illustrated film contact strip beside a crew-credit leaf, with abstract frames rather than event photographs.',
    caption: 'The Roll and The Crew · illustrated editorial archive.',
  },
} as const;

export type ExhibitId = keyof typeof projectExhibits;
export function getProjectExhibit(slug: string) {
  const exhibit = projectExhibits[slug as ExhibitId];
  if (!exhibit) throw new Error(`Missing project exhibit: ${slug}`);
  return { ...exhibit, src: `/exhibits/${slug}.svg` };
}
