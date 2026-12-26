/** Small, factual terms not always present in a short project title. */
export const projectSearchConcepts: Record<string, string> = {
  'hpc-boost': 'PMU CPU performance counters malware detection binary fixed subset oracle',
  'moe-memory-wall': 'memory prefetch expert weights HBM cache DRAM GPU latency stalls',
  'cmos-standard-cells':
    'digital VLSI timing propagation delay inverter NAND3 XOR physical layout parasitic extraction DRC LVS',
  'fsm-encoding':
    'VLSI design flow FSM finite state machine gray one-hot encoding generic synthesis coverage',
  'speaker-verification': 'speaker noise phase audio speech SNR EER equal error rate',
  'chronos-dsp': 'wireless multipath RF channel Doppler QPSK IQ BER',
  'modulation-studio': 'modulation DSP signal lab AM FM PM QPSK FFT BER constellation',
  kladde: 'private offline journal encrypted notes SQLCipher voice',
  'life-os': 'local desktop records recommendation contextual bandit',
  'riscv-simulator': 'RISC-V RV32I instruction trace PC registers assembler',
  'university-erp': 'role-based access authentication MySQL admin instructor student',
  tasveer: 'campus media archive photography photo essays',
};

/** A real résumé row, not an invented project or a Work filter. */
export const fftResumeEvidence = {
  id: 'open-resume-fft-ifft',
  title: 'FPGA / ARM FFT and IFFT',
  target: '/resume/#resume-project-fft-ifft',
  keywords: 'FPGA ARM FFT IFFT Vivado AXI DMA ILA logic analyzer hardware-software co-design',
} as const;
