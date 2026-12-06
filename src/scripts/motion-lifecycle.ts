export type MotionChangeDetail = {
  reduced: boolean;
};

const STORAGE_KEY = 'portfolio-motion';

export function getSavedMotionPreference(): 'reduced' | 'full' | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'reduced' || value === 'full' ? value : null;
  } catch {
    return null;
  }
}

export function isOsReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isMotionReduced(): boolean {
  if (typeof document === 'undefined') return false;
  return (
    isOsReducedMotion() ||
    document.documentElement.dataset.motion === 'reduced' ||
    document.documentElement.hasAttribute('data-motion-reduced')
  );
}

export function syncMotionAttributes(reduced = computeDesiredMotionReduced()): boolean {
  const root = document.documentElement;
  root.dataset.motion = reduced ? 'reduced' : 'full';
  if (reduced) {
    root.setAttribute('data-motion-reduced', 'true');
  } else {
    root.removeAttribute('data-motion-reduced');
  }
  return reduced;
}

export function computeDesiredMotionReduced(): boolean {
  return getSavedMotionPreference() === 'reduced';
}

export function setManualMotionPreference(reduced: boolean): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, reduced ? 'reduced' : 'full');
  } catch {
    // Session-only preference still applies when storage is blocked.
  }
  syncMotionAttributes(reduced);
  const effective = isMotionReduced();
  window.dispatchEvent(
    new CustomEvent<MotionChangeDetail>('motion:change', { detail: { reduced: effective } }),
  );
  window.dispatchEvent(new Event('portfolio-motion-change'));
  return effective;
}

export function toggleMotionPreference(): boolean {
  return setManualMotionPreference(!isMotionReduced());
}

let osMotionBound = false;

export function ensureOsMotionSync(): void {
  if (osMotionBound || typeof window === 'undefined') return;
  osMotionBound = true;
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    const reduced = syncMotionAttributes();
    window.dispatchEvent(
      new CustomEvent<MotionChangeDetail>('motion:change', { detail: { reduced } }),
    );
    window.dispatchEvent(new Event('portfolio-motion-change'));
  });
}

export function registerRouteLifecycle(setup: (signal: AbortSignal) => void | (() => void)): void {
  ensureOsMotionSync();
  let controller: AbortController | null = null;
  let cleanup: void | (() => void);

  const teardown = () => {
    controller?.abort();
    controller = null;
    if (typeof cleanup === 'function') {
      cleanup();
      cleanup = undefined;
    }
  };

  const mount = () => {
    syncMotionAttributes();
    teardown();
    controller = new AbortController();
    cleanup = setup(controller.signal);
  };

  document.addEventListener('astro:before-swap', teardown);
  document.addEventListener('astro:page-load', mount);
}
