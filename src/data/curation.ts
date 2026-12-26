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

/** One identifier per project, independent of the surface that features it. */
export const projectOrder = [...featuredProjects, ...archiveProjects] as const;
export function getProjectDatum(projectId: string): string {
  const index = projectOrder.findIndex((slug) => slug === projectId);
  if (index < 0) throw new Error(`Unknown project: ${projectId}`);
  return `P-${String(index + 1).padStart(2, '0')}`;
}
