/**
 * Public aggregates from the three individual coursework cases. Numeric
 * observations and experiment conditions live here; editorial explanations
 * remain in the case Markdown. Never include private reports, RTL or audio.
 */
export const cmosEvidence = {
  question: 'What changes after layout?',
  course: 'Digital VLSI Design',
  processNm: 65,
  voltageV: 1.08,
  temperatureC: 125,
  corner: 'slow',
  qualifier: 'Extracted simulation',
  inverter: { beforePs: 43.691, afterPs: 45.216, targetPs: 60 },
  xor: { worstPs: 121.8, targetPs: 150 },
} as const;

export const processCornerLabel = `${cmosEvidence.corner[0].toUpperCase()}${cmosEvidence.corner.slice(1)} process corner`;
export const delayDisplay = (ps: number) => Number(ps.toFixed(1));

export const fsmEvidence = {
  course: 'VLSI Design Flow',
  qualifier: 'Generic synthesis',
  gray: { cells: 63, flipFlops: 3 },
  oneHot: { cells: 84, flipFlops: 5 },
  combinations: 20,
} as const;

export const encodingReductionPercent = Math.round(
  (1 - fsmEvidence.gray.cells / fsmEvidence.oneHot.cells) * 100,
);

export const speakerEvidence = {
  course: 'Machine Learning',
  qualifier: 'Raw development EER',
  trials: 1824,
  cleanEer: 3.06,
  normalizedCleanEer: 2.55,
  noise: [
    { snr: 30, eer: 10.71 },
    { snr: 20, eer: 20.09 },
    { snr: 15, eer: 24.32 },
    { snr: 10, eer: 30.04 },
    { snr: 5, eer: 34.95 },
    { snr: 0, eer: 42.63 },
  ],
} as const;

export const zeroDbEer = speakerEvidence.noise.find(({ snr }) => snr === 0)!.eer;
export const eerDisplay = (eer: number) => eer.toFixed(2) + '%';
export const noiseSweepDescription =
  'Raw development equal error rates: ' +
  speakerEvidence.noise.map(({ snr, eer }) => `${snr} dB, ${eerDisplay(eer)}`).join('; ') +
  `. Clean control, ${eerDisplay(speakerEvidence.cleanEer)}.`;
