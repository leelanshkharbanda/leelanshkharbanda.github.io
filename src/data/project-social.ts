import {
  cmosEvidence,
  delayDisplay,
  fsmEvidence,
  speakerEvidence,
  zeroDbEer,
  eerDisplay,
} from './course-evidence.ts';
import { moeEvidence, decodeSpeedupDisplay } from './moe-evidence.ts';

/** Versioned portfolio share card, independent from each technical case's evidence card. */
export const defaultSocialPreview = {
  image: '/og-fieldbook-v3.png',
  alt: 'Leelansh Kharbanda — cobalt and neon Field Book portfolio with the Desk Buddy chip mascot.',
} as const;

export interface ProjectSocialCard {
  badge: string;
  title: readonly [string, string];
  result: string;
  qualifier: string;
  detail: string;
  color: string;
  altNote?: string;
}

/** Reviewed display copy: measured, simulated, development and artifact scopes stay explicit. */
export const projectSocialCards = {
  'cmos-standard-cells': {
    badge: 'VLSI DESIGN',
    title: [`${cmosEvidence.processNm} nm CMOS`, 'Standard cells'],
    result: `${delayDisplay(cmosEvidence.inverter.afterPs)} ps`,
    qualifier: cmosEvidence.qualifier,
    detail: 'Average inverter delay',
    color: '#ffdc63',
  },
  'fsm-encoding': {
    badge: 'VLSI DESIGN FLOW',
    title: ['Verilog FSM', 'State encoding'],
    result: `${fsmEvidence.gray.cells} vs ${fsmEvidence.oneHot.cells} cells`,
    qualifier: 'Generic Yosys synthesis',
    detail: 'Gray vs one-hot · not physical PPA',
    color: '#d9c9ff',
  },
  'speaker-verification': {
    badge: 'DSP / ML',
    title: ['Speaker', 'verification'],
    result: `${eerDisplay(speakerEvidence.cleanEer)} → ${eerDisplay(zeroDbEer)}`,
    qualifier: speakerEvidence.qualifier,
    detail: 'Clean → 0 dB synthetic noise',
    color: '#f5b8ce',
  },
  'hpc-boost': {
    badge: 'TEAM RESEARCH',
    title: ['HPC-Boost', 'Malware detection'],
    result: '0.889 F1',
    qualifier: '4 counters · measured traces',
    detail: 'Earlier held-out study · 45 binaries',
    color: '#ff8567',
    altNote: 'This is the earlier fixed-subset result, not the later iSES paper result',
  },
  'moe-memory-wall': {
    badge: 'COMPUTER ARCHITECTURE',
    title: ['MoE Memory', 'Wall'],
    result: decodeSpeedupDisplay(moeEvidence.tinyMoeProse.specHybrid.speedup),
    qualifier: 'Simulated decode speedup',
    detail: `${moeEvidence.tinyMoeProse.workload} vs on-demand LRU`,
    color: '#d9c9ff',
  },
  'chronos-dsp': {
    badge: 'DSP / RF',
    title: ['Chronos-DSP', 'Wireless channel'],
    result: 'v3.2.0',
    qualifier: 'Released wireless simulator',
    detail: '3D scene → simulated IQ and BER',
    color: '#75d6d2',
  },
  'modulation-studio': {
    badge: 'DSP / RF',
    title: ['Modulation', 'Studio'],
    result: 'QPSK · FFT',
    qualifier: 'Interactive browser DSP lab',
    detail: 'Modulation, channels and recovery',
    color: '#ffdc63',
  },
  kladde: {
    badge: 'LOCAL-FIRST SOFTWARE',
    title: ['Kladde', 'Private journal'],
    result: 'v0.1.0',
    qualifier: 'Offline-first Android journal',
    detail: 'SQLCipher · offline voice · OpenPGP',
    color: '#ff8567',
  },
  'life-os': {
    badge: 'SYSTEMS',
    title: ['Life OS', 'Local records'],
    result: 'SQLite + ONNX',
    qualifier: 'Local recall and recommendations',
    detail: 'Three-person desktop prototype',
    color: '#dfff68',
  },
  'riscv-simulator': {
    badge: 'COMPUTER ARCHITECTURE',
    title: ['RISC-V', 'Assembler & simulator'],
    result: 'x7 = 1 → 8',
    qualifier: 'Recorded branch traces',
    detail: 'x5 changes 0→1 · not cycle timing',
    color: '#75d6d2',
  },
  'university-erp': {
    badge: 'SYSTEMS',
    title: ['University ERP', 'Desktop app'],
    result: '3 roles',
    qualifier: 'Role-based access',
    detail: 'Admin · instructor · student',
    color: '#dfff68',
  },
  tasveer: {
    badge: 'MEDIA / SYSTEMS',
    title: ['Tasveer', 'Campus media archive'],
    result: 'Photo essays',
    qualifier: 'Public editorial archive',
    detail: 'Event coverage and crew credits',
    color: '#ffdc63',
  },
} as const satisfies Record<string, ProjectSocialCard>;

export function getProjectSocialMetadata(projectId: string) {
  if (!Object.hasOwn(projectSocialCards, projectId)) {
    throw new Error(`Missing social card copy for ${projectId}`);
  }
  const card = (projectSocialCards as Record<string, ProjectSocialCard>)[projectId]!;
  const alt =
    [
      card.title.join(' '),
      card.result,
      card.qualifier,
      card.detail,
      card.altNote,
      'Leelansh Kharbanda, IIIT Delhi',
    ]
      .filter(Boolean)
      .join('. ') + '.';
  return { image: `/og/${projectId}.png`, alt };
}
