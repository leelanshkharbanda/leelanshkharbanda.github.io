import type { WorkCategory } from '../scripts/site-actions';
import {
  cmosEvidence,
  delayDisplay,
  fsmEvidence,
  speakerEvidence,
  eerDisplay,
} from './course-evidence.ts';
import { moeEvidence, decodeLatencyDisplay, decodeSpeedupDisplay } from './moe-evidence.ts';

export type ProjectCategory = Exclude<WorkCategory, 'all'>;

export interface ProjectTechMeta {
  category: ProjectCategory;
  categoryLabel: string;
  target: string;
  metric: string;
  stackCell: string;
  /** Plain-language purpose for scanning the project index. */
  indexDescriptor: string;
  heroSpecs: readonly { label: string; value: string }[];
}

const { conditions, tinyMoeProse } = moeEvidence;
const { lru, specHybrid } = tinyMoeProse;

export const projectTechMeta: Record<string, ProjectTechMeta> = {
  'cmos-standard-cells': {
    indexDescriptor: 'Cell design and layout',
    category: 'vlsi',
    categoryLabel: 'VLSI / ARCH',
    target: `${cmosEvidence.processNm} nm CMOS`,
    metric: `${delayDisplay(cmosEvidence.inverter.afterPs)} ps extracted inverter delay (sim)`,
    stackCell: 'Virtuoso · Calibre · ELDO',
    heroSpecs: [
      { label: 'Cell family', value: 'Inverter · NAND3 · XOR' },
      { label: 'Evidence', value: 'Layout checks + extracted simulation' },
    ],
  },
  'fsm-encoding': {
    indexDescriptor: 'RTL state encoding',
    category: 'vlsi',
    categoryLabel: 'VLSI / ARCH',
    target: 'Five-state Mealy controller',
    metric: `${fsmEvidence.gray.cells} vs ${fsmEvidence.oneHot.cells} generic cells`,
    stackCell: 'Verilog · Icarus · Yosys',
    heroSpecs: [
      { label: 'Compared', value: 'Gray and one-hot RTL' },
      { label: 'Evidence', value: 'Coverage + generic synthesis' },
    ],
  },
  'speaker-verification': {
    indexDescriptor: 'Speaker checks in noise',
    category: 'dsp',
    categoryLabel: 'DSP / ML',
    target: 'Speaker-disjoint evaluation',
    metric: `${eerDisplay(speakerEvidence.cleanEer)} clean dev EER`,
    stackCell: 'PyTorch · GMM-UBM',
    heroSpecs: [
      { label: 'Signal', value: 'Phase-derived cepstral features' },
      { label: 'Evidence', value: 'Clean and noisy development trials' },
    ],
  },
  kladde: {
    indexDescriptor: 'Offline encrypted journal',
    category: 'systems',
    categoryLabel: 'SYSTEMS',
    target: 'Android 17 · API 37',
    metric: 'v0.1.0 · SQLCipher',
    stackCell: 'Kotlin · Compose · Room',
    heroSpecs: [
      { label: 'Target', value: 'Android 17 (API 37) · Offline-First' },
      { label: 'Storage', value: 'Room · SQLCipher 4.22 · OpenPGP' },
      { label: 'Capture', value: 'Notes · Mood · Photos · Offline Voice' },
      { label: 'Stack', value: 'Kotlin · Jetpack Compose · Biometrics' },
      { label: 'Release', value: 'v0.1.0 · Dec 25, 2026 · Solo' },
    ],
  },
  'chronos-dsp': {
    indexDescriptor: 'Wireless channel simulator',
    category: 'dsp',
    categoryLabel: 'DSP / RF',
    target: 'Elixir + Rust NIF',
    metric: 'v3.2.0 released',
    stackCell: 'Elixir · Phoenix · Rust',
    heroSpecs: [
      { label: 'Target', value: '3D RF Scene · Elixir + Rust NIF' },
      { label: 'Execution', value: 'Dirty CPU NIF · xorshift64*' },
      { label: 'CI (Nov 25)', value: '459 Elixir + 41 prop + 6 Rust tests' },
      { label: 'Stack', value: 'Elixir · Phoenix · LiveView · Rust' },
      { label: 'Release', value: 'v3.2.0 · Solo' },
    ],
  },
  'life-os': {
    indexDescriptor: 'Local information retrieval',
    category: 'systems',
    categoryLabel: 'SYSTEMS',
    target: 'Tauri 2 Desktop',
    metric: 'SQLite + ONNX + Bandit',
    stackCell: 'Rust · React 19 · TS',
    heroSpecs: [
      { label: 'Target', value: 'Local Desktop · Tauri 2' },
      { label: 'Retrieval', value: 'ONNX Runtime · LanceDB' },
      { label: 'Key Result', value: 'UCB & Thompson contextual bandit' },
      { label: 'Stack', value: 'Rust · SQLx · SQLite · React 19' },
      { label: 'Credit', value: 'Team project · 3 people' },
    ],
  },
  'modulation-studio': {
    indexDescriptor: 'Browser modulation lab',
    category: 'dsp',
    categoryLabel: 'DSP / RF',
    target: 'Browser Canvas 2D',
    metric: '66 Vitest tests',
    stackCell: 'JS · FFT · Canvas 2D',
    heroSpecs: [
      { label: 'Target', value: 'Browser DSP · Zero Backend' },
      { label: 'Schemes', value: 'AM/FM/PM · BPSK/QPSK/16-QAM' },
      { label: 'CI (Nov 25)', value: '66 Vitest tests passed' },
      { label: 'Stack', value: 'JavaScript · Canvas 2D · FFT' },
      { label: 'Credit', value: 'Team project · 2 people' },
    ],
  },
  'hpc-boost': {
    indexDescriptor: 'CPU malware detection',
    category: 'vlsi',
    categoryLabel: 'VLSI / ARCH',
    target: 'x86-64 KVM PMU',
    metric: '0.889 F1 · 45 binaries',
    stackCell: 'Python · XGBoost',
    heroSpecs: [
      { label: 'Target', value: 'x86-64 KVM · 4 PMU Counters' },
      { label: 'Earlier study', value: '45 binaries · 225 runs · 715 sets' },
      { label: 'Key Result', value: '0.889 F1 · 0.886 bal. accuracy' },
      { label: 'Stack', value: 'Python · PMU · XGBoost' },
      { label: 'Status', value: 'Research · Measured traces' },
    ],
  },
  'moe-memory-wall': {
    indexDescriptor: 'GPU expert prefetch',
    category: 'vlsi',
    categoryLabel: 'VLSI / ARCH',
    target: `${conditions.gpu} ${conditions.memoryGB} GB Sim`,
    metric: `${decodeSpeedupDisplay(specHybrid.speedup)} vs LRU (sim)`,
    stackCell: 'C++ · LLMSimulator',
    heroSpecs: [
      {
        label: 'Target',
        value: `${conditions.memoryGB} GB ${conditions.gpu} Sim · C=${conditions.cacheExperts} HBM`,
      },
      {
        label: 'Latency',
        value: `${decodeLatencyDisplay(specHybrid.totalMs)} vs ${decodeLatencyDisplay(lru.totalMs)} ms/tok (sim)`,
      },
      {
        label: 'Key Result',
        value: `${decodeSpeedupDisplay(specHybrid.speedup)} ${tinyMoeProse.workload.replace(' ', '-')} decode (sim)`,
      },
      { label: 'Stack', value: 'C++ · Python · LLMSimulator' },
      { label: 'Credit', value: 'Group coursework · Simulation' },
    ],
  },
  'riscv-simulator': {
    indexDescriptor: 'CPU instruction simulator',
    category: 'vlsi',
    categoryLabel: 'VLSI / ARCH',
    target: 'RV32I Subset',
    metric: '32 regs · 32 words',
    stackCell: 'Python · RV32I ISA',
    heroSpecs: [
      { label: 'Target', value: 'RV32I Subset · 32-bit Words' },
      { label: 'Model', value: '32 Registers · 128 KiB allocated' },
      { label: 'Key Result', value: 'Two-pass assembler + trace' },
      { label: 'Stack', value: 'Python · R/I/S/B/J encoding' },
      { label: 'Credit', value: 'Team project · 4 people' },
    ],
  },
  'university-erp': {
    indexDescriptor: 'Campus admin system',
    category: 'systems',
    categoryLabel: 'SYSTEMS',
    target: 'Java 17 + MySQL 8',
    metric: '2-Schema Auth/ERP',
    stackCell: 'Java Swing · Gradle',
    heroSpecs: [
      { label: 'Target', value: 'Desktop ERP · Java 17+' },
      { label: 'Database', value: 'Separate Auth & ERP MySQL 8' },
      { label: 'Key Result', value: 'Admin, instructor & student RBAC' },
      { label: 'Stack', value: 'Java Swing · Gradle · MySQL' },
      { label: 'Credit', value: 'Team project · 2 people' },
    ],
  },
  tasveer: {
    indexDescriptor: 'Media society archive',
    category: 'systems',
    categoryLabel: 'SYSTEMS',
    target: 'Static · Pages',
    metric: 'Live Media Archive',
    stackCell: 'HTML · CSS · GSAP',
    heroSpecs: [
      { label: 'Target', value: 'Static Web · GitHub Pages' },
      { label: 'Structure', value: 'THE ROLL · THE CREW' },
      { label: 'Key Result', value: 'Live IIITD media society archive' },
      { label: 'Stack', value: 'HTML · CSS · JavaScript · GSAP' },
      { label: 'Role', value: 'Coordinator · former event lead' },
    ],
  },
};
