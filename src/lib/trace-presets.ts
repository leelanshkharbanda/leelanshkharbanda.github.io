import type { FindingValue } from './finding-url';

export type AnomalyPresetId = FindingValue<'preset'>;

export const ANOMALY_PRESETS: readonly {
  id: AnomalyPresetId;
  label: string;
  scatterScale: number;
  rotationDelta: number;
}[] = [
  { id: 'awgn', label: 'Clean AWGN', scatterScale: 0.45, rotationDelta: 0 },
  { id: 'isi', label: 'Multipath ISI', scatterScale: 1.35, rotationDelta: -0.15 },
  { id: 'cfo', label: 'CFO Drift', scatterScale: 0.75, rotationDelta: 0.58 },
];
