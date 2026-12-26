import { describe, expect, it } from 'vitest';
import { branchTraces, formatPc, traceStateAt, traceSource } from '../../src/data/rv-branch-trace';

describe('recorded RISC-V branch traces', () => {
  const [zero, one] = branchTraces;

  it('matches the two reproduced machine-word programs, differing in the input only', () => {
    expect(zero.words[0]).toBe('00000293');
    expect(one.words[0]).toBe('00100293');
    expect(zero.words.slice(1)).toEqual(['00028463', '00700313', '00130393', '00000063']);
    expect(one.words.slice(1)).toEqual(zero.words.slice(1));
    expect(traceSource).toContain('292f7250a2f23ae9c04adc42462039ed3b7642df/Simulator_new.py');
  });

  it('uses recorded next PCs rather than inventing a state for a skipped instruction', () => {
    expect(zero.seq.map((entry) => entry.nextPC)).toEqual([4, 12, 16, 16]);
    expect(one.seq.map((entry) => entry.nextPC)).toEqual([4, 8, 12, 16, 16]);
    expect(traceStateAt(zero, 8)).toBeUndefined();
    expect(traceStateAt(one, 8)?.x6).toBe(7);
    expect(traceStateAt(zero, 12)?.x7).toBe(1);
    expect(traceStateAt(one, 12)?.x7).toBe(8);
    expect(formatPc(12)).toBe('0x0C');
  });
});
