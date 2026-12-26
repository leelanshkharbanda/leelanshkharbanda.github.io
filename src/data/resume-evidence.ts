import type { resumeProjects } from './curation';

type ResumeProjectId = (typeof resumeProjects)[number];

export interface ResumeProof {
  cue: string;
  question: string;
  comparison: readonly [{ value: string; label: string }, { value: string; label: string }];
  limit: string;
  anchor: 'prefetch-comparison' | 'course-evidence';
}

interface ResumeProjectDetail {
  scope: string;
  summary: string;
  proof: ResumeProof;
}

// The same values drive the concise print-safe summaries, web cue and proof note.
// Each proof links to, and is browser-tested against, the matching case figure.
const moe = {
  speedup: '1.27×',
  calibrated: '1.04×',
  onDemand: '21.18 ms',
  prefetched: '16.65 ms',
  additionalTraffic: '5.0%',
};
const inverter = { before: '43.7 ps', after: '45.2 ps', xor: '121.8 ps' };
const fsm = { gray: 63, oneHot: 84, combinations: 20 };
const voice = { clean: '3.06%', noisy: '42.63%', trials: '1,824' };

export const resumeProjectDetails: Record<ResumeProjectId, ResumeProjectDetail> = {
  'moe-memory-wall': {
    scope: 'Group architecture project',
    summary: `Simulated expert prefetching and bounded HBM caching in C++/Python. At a 64-expert cache budget, decode was ${moe.speedup} faster on TinyMoE prose and ${moe.calibrated} on Mixtral-calibrated routing versus on-demand LRU.`,
    proof: {
      cue: `${moe.speedup} simulated`,
      question: 'Compare decode latency',
      comparison: [
        { value: moe.onDemand, label: 'On demand + LRU' },
        { value: moe.prefetched, label: 'Spec-hybrid prefetch' },
      ],
      limit: `${moe.additionalTraffic} more data moved; only ${moe.calibrated} on Mixtral-calibrated routing. Simulated, not measured GPU speed.`,
      anchor: 'prefetch-comparison',
    },
  },
  'cmos-standard-cells': {
    scope: 'Digital VLSI Design',
    summary: `Designed a 65 nm inverter, NAND3, and 12-transistor XOR. Ran Calibre DRC, LVS, and extraction; post-layout simulation gave ${inverter.after} average inverter delay and ${inverter.xor} worst-corner XOR delay.`,
    proof: {
      cue: `${inverter.after} post-layout`,
      question: 'Compare inverter delay',
      comparison: [
        { value: inverter.before, label: 'Before extraction' },
        { value: inverter.after, label: 'After extraction' },
      ],
      limit:
        'Slow process corner, 1.08 V and 125 °C. Both are simulations, not fabricated-silicon measurements.',
      anchor: 'course-evidence',
    },
  },
  'fsm-encoding': {
    scope: 'VLSI Design Flow',
    summary: `Verified all ${fsm.combinations} state/input pairs in a five-state Verilog FSM. Yosys synthesized ${fsm.gray} generic cells for Gray encoding and ${fsm.oneHot} for one-hot encoding.`,
    proof: {
      cue: `${fsm.gray} vs ${fsm.oneHot} cells`,
      question: 'Compare state encodings',
      comparison: [
        { value: String(fsm.gray), label: 'Gray encoding · generic cells' },
        { value: String(fsm.oneHot), label: 'One-hot encoding · generic cells' },
      ],
      limit: `${fsm.combinations}/${fsm.combinations} state/input pairs verified. Generic synthesis counts do not establish physical area, timing, or power.`,
      anchor: 'course-evidence',
    },
  },
  'speaker-verification': {
    scope: 'Machine Learning',
    summary: `Built a phase-based GMM-UBM speaker verifier with speaker-disjoint evaluation. Recorded ${voice.clean} raw equal error rate on clean development trials and tested noise sensitivity.`,
    proof: {
      cue: `${voice.clean} clean EER`,
      question: 'Compare verification error',
      comparison: [
        { value: voice.clean, label: 'Clean development trials' },
        { value: voice.noisy, label: '0 dB synthetic probe noise' },
      ],
      limit: `Raw equal error rate, not accuracy. ${voice.trials} clean development trials; enrolled speech and model held fixed.`,
      anchor: 'course-evidence',
    },
  },
};
