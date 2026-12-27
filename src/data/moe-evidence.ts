/** Public simulator aggregates from the immutable results table, not GPU measurements.
 * Latencies are milliseconds per token. Keep reviewed ratios/percentages at
 * their stated precision rather than deriving
 * them from the rounded latency values displayed in the portfolio.
 */
const resultsSource =
  'https://github.com/leelanshkharbanda/MoE-Memory-Wall-CA-Project/blob/9e2e984bc6cba42199b6b28466debc1cbfc755f7/RESULTS.md';

export const moeEvidence = {
  resultsSource,
  question: 'When does prefetching pay off?',
  conditions: { batch: 1, gpu: 'H100', memoryGB: 80, cacheExperts: 64 },
  tinyMoeProse: {
    workload: 'TinyMoE prose',
    source: `${resultsSource}#L138-L145`,
    lru: { id: 'lru', label: 'On demand + LRU', totalMs: 21.18, stallMs: 10.85 },
    stMoe: {
      id: 'st-moe',
      label: 'ST-MoE reimplementation',
      totalMs: 21.63,
      stallMs: 11.3,
      extraTrafficPercent: 23.3,
    },
    specHybrid: {
      id: 'spec-hybrid',
      label: 'Spec-hybrid prefetch',
      totalMs: 16.65,
      stallMs: 6.32,
      speedup: 1.27,
      extraTrafficPercent: 5.0,
      waitReductionPercent: 41.7,
    },
  },
  calibrated: {
    workload: 'Mixtral-calibrated routing',
    policy: 'spec-hybrid',
    lruMs: 23.1,
    prefetchedMs: 22.19,
    speedup: 1.04,
    source: `${resultsSource}#L232-L239`,
  },
  // A separate experiment, not a fourth TinyMoE-prose policy or a spec-hybrid result.
  uniform: {
    workload: 'uniform random routing',
    policy: 'st-hybrid',
    policyLabel: 'ST-hybrid',
    latencyMs: 24.73,
    speedup: 1.0,
    source: `${resultsSource}#L277-L282`,
  },
} as const;

export const decodeLatencyDisplay = (ms: number) => ms.toFixed(2);
export const decodeSpeedupDisplay = (ratio: number) => `${ratio.toFixed(2)}×`;
