import type { resumeProjects } from './curation';
import {
  cmosEvidence,
  processCornerLabel,
  delayDisplay,
  fsmEvidence,
  speakerEvidence,
  zeroDbEer,
  eerDisplay,
} from './course-evidence';
import { moeEvidence, decodeLatencyDisplay, decodeSpeedupDisplay } from './moe-evidence';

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
const { conditions, tinyMoeProse, calibrated } = moeEvidence;
const { lru, specHybrid } = tinyMoeProse;
const inverter = {
  before: `${delayDisplay(cmosEvidence.inverter.beforePs)} ps`,
  after: `${delayDisplay(cmosEvidence.inverter.afterPs)} ps`,
  xor: `${delayDisplay(cmosEvidence.xor.worstPs)} ps`,
};
const fsm = {
  gray: fsmEvidence.gray.cells,
  oneHot: fsmEvidence.oneHot.cells,
  combinations: fsmEvidence.combinations,
};
const voice = {
  clean: eerDisplay(speakerEvidence.cleanEer),
  noisy: eerDisplay(zeroDbEer),
  trials: speakerEvidence.trials.toLocaleString('en-US'),
};

export const resumeProjectDetails: Record<ResumeProjectId, ResumeProjectDetail> = {
  'moe-memory-wall': {
    scope: 'Group architecture project',
    summary: `Simulated expert prefetching and bounded HBM caching in C++/Python. At a ${conditions.cacheExperts}-expert cache (batch ${conditions.batch}, ${conditions.gpu} model), ${specHybrid.id} gave decode speedups of ${decodeSpeedupDisplay(specHybrid.speedup)} on ${tinyMoeProse.workload} and ${decodeSpeedupDisplay(calibrated.speedup)} on ${calibrated.workload} vs on-demand LRU.`,
    proof: {
      cue: `${decodeSpeedupDisplay(specHybrid.speedup)} simulated`,
      question: 'Compare decode latency',
      comparison: [
        { value: `${decodeLatencyDisplay(lru.totalMs)} ms`, label: lru.label },
        { value: `${decodeLatencyDisplay(specHybrid.totalMs)} ms`, label: specHybrid.label },
      ],
      limit: `${specHybrid.extraTrafficPercent.toFixed(1)}% more data moved; only ${decodeSpeedupDisplay(calibrated.speedup)} on ${calibrated.workload}. Simulated, not measured GPU speed.`,
      anchor: 'prefetch-comparison',
    },
  },
  'cmos-standard-cells': {
    scope: cmosEvidence.course,
    summary: `Designed a ${cmosEvidence.processNm} nm inverter, NAND3, and 12-transistor XOR. Ran Calibre DRC, LVS, and extraction; post-layout simulation gave ${inverter.after} average inverter delay and ${inverter.xor} worst-corner XOR delay.`,
    proof: {
      cue: `${inverter.after} post-layout`,
      question: 'Compare inverter delay',
      comparison: [
        { value: inverter.before, label: 'Before extraction' },
        { value: inverter.after, label: 'After extraction' },
      ],
      limit: `${processCornerLabel}, ${cmosEvidence.voltageV} V and ${cmosEvidence.temperatureC} °C. Both are simulations, not fabricated-silicon measurements.`,
      anchor: 'course-evidence',
    },
  },
  'fsm-encoding': {
    scope: fsmEvidence.course,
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
    scope: speakerEvidence.course,
    summary: `Built a phase-based GMM-UBM speaker verifier with speaker-disjoint evaluation. Recorded a ${voice.clean} raw equal error rate on clean development trials and tested noise sensitivity.`,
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
