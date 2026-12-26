// Only these route-local, intentional findings belong in a share URL.
// Ordinary navigation context and all unrelated search parameters are preserved.
const chronosProof = { path: '/work/chronos-dsp/', anchor: 'trace-title' } as const;
const findingRules = {
  branch: {
    path: '/work/riscv-simulator/',
    anchor: 'riscv-branch-trace',
    values: ['0', '1'],
    defaultValue: '0',
  },
  policy: {
    path: '/work/moe-memory-wall/',
    anchor: 'prefetch-comparison',
    values: ['lru', 'st-moe', 'spec-hybrid'],
    defaultValue: 'spec-hybrid',
  },
  stage: {
    ...chronosProof,
    values: ['0', '1', '2', '3'],
    defaultValue: '0',
  },
  preset: {
    ...chronosProof,
    values: ['default', 'awgn', 'isi', 'cfo'],
    defaultValue: 'default',
  },
} as const;

export type FindingKey = keyof typeof findingRules;
export type FindingValue<Key extends FindingKey> = (typeof findingRules)[Key]['values'][number];
type FindingSelection = Partial<Record<FindingKey, string>>;

function allowedValue(key: FindingKey, value: string | null): value is string {
  return value !== null && (findingRules[key].values as readonly string[]).includes(value);
}

export function readFindingParameter<Key extends FindingKey>(
  params: URLSearchParams,
  key: Key,
): FindingValue<Key> | null {
  const value = params.get(key);
  return allowedValue(key, value) ? (value as FindingValue<Key>) : null;
}

export function findingAnchor(key: FindingKey): string {
  return findingRules[key].anchor;
}

export function defaultFindingValue(key: FindingKey): string {
  return findingRules[key].defaultValue;
}

/** Construct a local URL without adding a history entry or moving the current viewport. */
export function updatedFindingUrl(current: URL, selection: FindingSelection): URL {
  const next = new URL(current.href);
  for (const key of Object.keys(selection) as FindingKey[]) {
    const rule = findingRules[key];
    const value = selection[key] ?? null;
    if (!allowedValue(key, value) || next.pathname !== rule.path) continue;
    if (value === rule.defaultValue) next.searchParams.delete(key);
    else next.searchParams.set(key, value);
    next.hash = rule.anchor;
  }
  return next;
}

export function syncFindingUrl(selection: FindingSelection): void {
  const next = updatedFindingUrl(new URL(window.location.href), selection);
  if (next.href !== window.location.href) {
    // replaceState preserves browser Back behavior and does not scroll to the proof.
    window.history.replaceState(window.history.state, '', next);
  }
}
