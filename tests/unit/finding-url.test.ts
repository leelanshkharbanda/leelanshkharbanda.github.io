import { describe, expect, it } from 'vitest';
import {
  defaultFindingValue,
  readFindingParameter,
  updatedFindingUrl,
} from '../../src/lib/finding-url';

const base = 'https://leelanshkharbanda.github.io';
describe('shareable finding URL state', () => {
  it('keeps only safe enumerated values for the three controls', () => {
    for (const [key, values] of [
      ['branch', ['0', '1']],
      ['policy', ['lru', 'st-moe', 'spec-hybrid']],
      ['stage', ['0', '1', '2', '3']],
      ['preset', ['default', 'awgn', 'isi', 'cfo']],
    ] as const) {
      for (const value of values) {
        expect(readFindingParameter(new URLSearchParams({ [key]: value }), key)).toBe(value);
      }
      expect(
        readFindingParameter(new URLSearchParams({ [key]: 'https://example.com/#x' }), key),
      ).toBeNull();
      expect(readFindingParameter(new URLSearchParams({ [key]: '' }), key)).toBeNull();
    }
    expect(defaultFindingValue('branch')).toBe('0');
    expect(defaultFindingValue('policy')).toBe('spec-hybrid');
  });

  it('retains originating navigation fields and anchors the actual result', () => {
    const branch = updatedFindingUrl(
      new URL(base + '/work/riscv-simulator/?category=vlsi&view=index'),
      { branch: '1' },
    );
    expect(branch.href).toBe(
      base + '/work/riscv-simulator/?category=vlsi&view=index&branch=1#riscv-branch-trace',
    );
    const policy = updatedFindingUrl(
      new URL(base + '/work/moe-memory-wall/?from=resume&at=moe-memory-wall'),
      { policy: 'lru' },
    );
    expect(policy.href).toBe(
      base + '/work/moe-memory-wall/?from=resume&at=moe-memory-wall&policy=lru#prefetch-comparison',
    );
    expect(updatedFindingUrl(policy, { policy: 'spec-hybrid' }).href).toBe(
      base + '/work/moe-memory-wall/?from=resume&at=moe-memory-wall#prefetch-comparison',
    );
  });

  it('shares the exact selected Chronos stage and anomaly preset together, then removes defaults', () => {
    const current = new URL(base + '/work/chronos-dsp/?view=index');
    const changed = updatedFindingUrl(current, { stage: '2', preset: 'cfo' });
    expect(changed.href).toBe(
      base + '/work/chronos-dsp/?view=index&stage=2&preset=cfo#trace-title',
    );
    expect(updatedFindingUrl(changed, { stage: '0', preset: 'default' }).href).toBe(
      base + '/work/chronos-dsp/?view=index#trace-title',
    );
    expect(
      updatedFindingUrl(current, { branch: '1', policy: 'lru', stage: '99', preset: 'x' }).href,
    ).toBe(current.href);
    const unrelated = new URL(base + '/about/?keep=1');
    expect(updatedFindingUrl(unrelated, { stage: '2', preset: 'cfo' }).href).toBe(unrelated.href);
  });
});
