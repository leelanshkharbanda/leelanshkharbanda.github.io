export type WorkCategory = 'all' | 'vlsi' | 'dsp' | 'systems';

export async function copyEmailAddress(email: string): Promise<'copied' | 'error'> {
  if (!email) return 'error';
  try {
    await navigator.clipboard.writeText(email);
    return 'copied';
  } catch {
    return 'error';
  }
}

export function dispatchWorkFilter(category: WorkCategory): void {
  window.dispatchEvent(
    new CustomEvent<{ category: WorkCategory }>('work:filter', {
      detail: { category },
    }),
  );
}

export function dispatchSignalPulse(count = 6): void {
  window.dispatchEvent(
    new CustomEvent<{ count?: number }>('signal:pulse', {
      detail: { count },
    }),
  );
}
