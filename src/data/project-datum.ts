/**
 * Permanent public project codes. Assign a new unused code when adding a
 * case; changing its display position does not change its identity.
 */
export const projectDatums = {
  'hpc-boost': 'P-01',
  'moe-memory-wall': 'P-02',
  kladde: 'P-03',
  'life-os': 'P-04',
  'chronos-dsp': 'P-05',
  'modulation-studio': 'P-06',
  'cmos-standard-cells': 'P-07',
  'fsm-encoding': 'P-08',
  'speaker-verification': 'P-09',
  'riscv-simulator': 'P-10',
  'university-erp': 'P-11',
  tasveer: 'P-12',
} as const;

export function getProjectDatum(projectId: string): string {
  if (!Object.hasOwn(projectDatums, projectId)) throw new Error(`Unknown project: ${projectId}`);
  return projectDatums[projectId as keyof typeof projectDatums];
}
