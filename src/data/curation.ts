export { getProjectDatum } from './project-datum.ts';

export const homepageProjects = ['hpc-boost', 'moe-memory-wall', 'chronos-dsp'] as const;
export const featuredProjects = [
  'hpc-boost',
  'moe-memory-wall',
  'kladde',
  'life-os',
  'chronos-dsp',
  'modulation-studio',
  'cmos-standard-cells',
  'fsm-encoding',
  'speaker-verification',
] as const;
export const resumeProjects = [
  'moe-memory-wall',
  'cmos-standard-cells',
  'fsm-encoding',
  'speaker-verification',
] as const;
export const archiveProjects = ['riscv-simulator', 'university-erp', 'tasveer'] as const;

/** Presentation order only. Permanent public codes live in project-datum. */
export const projectOrder = [...featuredProjects, ...archiveProjects] as const;
