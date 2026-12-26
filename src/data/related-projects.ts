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
      'Compare selected CPU counter traces for detection with simulated GPU cache residency and decode latency.',
  },
  'moe-memory-wall': {
    slug: 'hpc-boost',
    reason:
      'From simulated cache latency to observed CPU counter traces used for malware detection.',
  },
  'cmos-standard-cells': {
    slug: 'fsm-encoding',
    reason:
      'Physical cell layouts and extracted timing are a different stage of VLSI design from comparing generic synthesis of state encodings.',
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
      'Compare two different uses of phase and noisy signals: speech features for verification, and modulation and receiver recovery.',
  },
  kladde: {
    slug: 'life-os',
    reason:
      'Both keep records locally: encrypted Android journaling versus desktop SQLite records, embedding recall and adaptive recommendations.',
  },
  'life-os': {
    slug: 'kladde',
    reason:
      'Compare desktop local data retrieval with an offline-first journal that encrypts captured notes, photos and voice.',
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
