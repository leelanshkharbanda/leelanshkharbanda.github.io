export const traceSource =
  'https://github.com/leelanshkharbanda/RISC-V-Assembler-and-Simulator/blob/292f7250a2f23ae9c04adc42462039ed3b7642df/Simulator_new.py';

/** Recorded by the public assembler and functional simulator, not calculated in the browser. */
export const branchTraces = [
  {
    input: 0,
    words: ['00000293', '00028463', '00700313', '00130393', '00000063'],
    seq: [
      {
        nextPC: 4,
        x5: 0,
        x6: 0,
        x7: 0,
      },
      {
        nextPC: 12,
        x5: 0,
        x6: 0,
        x7: 0,
      },
      {
        nextPC: 16,
        x5: 0,
        x6: 0,
        x7: 1,
      },
      {
        nextPC: 16,
        x5: 0,
        x6: 0,
        x7: 1,
      },
    ],
  },
  {
    input: 1,
    words: ['00100293', '00028463', '00700313', '00130393', '00000063'],
    seq: [
      {
        nextPC: 4,
        x5: 1,
        x6: 0,
        x7: 0,
      },
      {
        nextPC: 8,
        x5: 1,
        x6: 0,
        x7: 0,
      },
      {
        nextPC: 12,
        x5: 1,
        x6: 7,
        x7: 0,
      },
      {
        nextPC: 16,
        x5: 1,
        x6: 7,
        x7: 8,
      },
      {
        nextPC: 16,
        x5: 1,
        x6: 7,
        x7: 8,
      },
    ],
  },
] as const;

export const branchProgram = [
  { pc: 0, asm: 'addi x5,x0,input' },
  { pc: 4, asm: 'beq x5,x0,skip' },
  { pc: 8, asm: 'addi x6,x0,7' },
  { pc: 12, asm: 'addi x7,x6,1' },
  { pc: 16, asm: 'beq x0,x0,0' },
] as const;

export function formatPc(pc: number): string {
  return '0x' + pc.toString(16).toUpperCase().padStart(2, '0');
}

type BranchTrace = (typeof branchTraces)[number];
export function traceStateAt(trace: BranchTrace, pc: number) {
  return trace.seq.find((_, index) => (index === 0 ? 0 : trace.seq[index - 1]?.nextPC) === pc);
}
