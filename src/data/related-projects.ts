import { projectOrder } from './curation';

type ProjectSlug = (typeof projectOrder)[number];
interface RelatedProject {
  slug: ProjectSlug;
  reason: string;
}

/** Curated comparisons grounded in the two public case studies, not the order of the cards. */
const relatedProjects: Record<ProjectSlug, RelatedProject> = {
  'hpc-boost': {
    slug: 'moe-memory-wall',
    reason:
      'HPC-Boost uses recorded CPU counter traces; MoE Memory Wall simulates how GPU cache residency affects decode latency.',
  },
  'moe-memory-wall': {
    slug: 'hpc-boost',
    reason:
      'HPC-Boost uses recorded CPU counter traces for malware detection, rather than simulated memory stalls.',
  },
  'cmos-standard-cells': {
    slug: 'fsm-encoding',
    reason:
      'The cell study simulates timing after layout; the FSM compares state encodings using generic synthesis before layout.',
  },
  'fsm-encoding': {
    slug: 'cmos-standard-cells',
    reason:
      'Generic logic synthesis does not measure parasitics or physical timing; the 65 nm lab examines those in standard cells.',
  },
  'riscv-simulator': {
    slug: 'fsm-encoding',
    reason:
      'Both expose state changes: instruction and register traces in an ISA, versus state/input transition coverage in Verilog.',
  },
  'chronos-dsp': {
    slug: 'modulation-studio',
    reason:
      'Chronos models wireless geometry; the browser lab exposes modulation, noisy channels and constellation behavior.',
  },
  'modulation-studio': {
    slug: 'chronos-dsp',
    reason:
      'Both work with QPSK and channel effects, but Chronos links the simulated signal to moving room geometry.',
  },
  'speaker-verification': {
    slug: 'modulation-studio',
    reason:
      'Speaker verification uses phase-derived features. In Modulation Studio, phase offsets and noise affect receiver recovery.',
  },
  kladde: {
    slug: 'life-os',
    reason:
      'Both keep records locally: encrypted Android journaling versus desktop SQLite records, embedding recall and adaptive recommendations.',
  },
  'life-os': {
    slug: 'kladde',
    reason: 'Life OS retrieves local desktop records; Kladde is an offline-first phone journal.',
  },
  'university-erp': {
    slug: 'life-os',
    reason:
      'Two database-backed desktop apps: a MySQL ERP with role-based access versus local SQLite records and retrieval.',
  },
  tasveer: {
    slug: 'kladde',
    reason:
      'Compare organizing photographs for a public editorial archive with capturing them in a private, offline-first journal.',
  },
};

export function getRelatedProject(projectId: string): RelatedProject {
  const related = relatedProjects[projectId as ProjectSlug];
  if (!related) throw new Error(`Unknown project: ${projectId}`);
  return related;
}
