import { registerRouteLifecycle } from './motion-lifecycle';

export function attachClipPill(
  wrap: HTMLElement,
  overlay: HTMLElement,
  items: HTMLElement[],
  signal: AbortSignal,
  getDefaultItem: () => HTMLElement | null,
): () => void {
  const moveClipTo = (target: HTMLElement | null) => {
    const wrapWidth = wrap.offsetWidth;
    if (!target || wrapWidth <= 0) {
      overlay.style.setProperty('--clip-left', '100%');
      overlay.style.setProperty('--clip-right', '0%');
      return;
    }
    const leftPct = Math.max(0, (target.offsetLeft / wrapWidth) * 100);
    const rightPct = Math.max(
      0,
      ((wrapWidth - (target.offsetLeft + target.offsetWidth)) / wrapWidth) * 100,
    );
    overlay.style.setProperty('--clip-left', `${leftPct.toFixed(3)}%`);
    overlay.style.setProperty('--clip-right', `${rightPct.toFixed(3)}%`);
  };

  for (const item of items) {
    item.addEventListener('pointerenter', () => moveClipTo(item), { signal });
    item.addEventListener('focus', () => moveClipTo(item), { signal });
  }

  wrap.addEventListener('pointerleave', () => moveClipTo(getDefaultItem()), { signal });
  wrap.addEventListener(
    'focusout',
    (event) => {
      if (!wrap.contains(event.relatedTarget as Node | null)) {
        moveClipTo(getDefaultItem());
      }
    },
    { signal },
  );

  const ro = new ResizeObserver(() => moveClipTo(getDefaultItem()));
  ro.observe(wrap);

  moveClipTo(getDefaultItem());
  return () => ro.disconnect();
}

registerRouteLifecycle((signal) => {
  const mobileNav = document.querySelector<HTMLDetailsElement>('.mobile-nav');
  if (mobileNav) {
    const summary = mobileNav.querySelector<HTMLElement>('summary');
    mobileNav.addEventListener(
      'click',
      (event) => {
        if (event.target instanceof Element && event.target.closest('a[href^="#"]')) {
          mobileNav.open = false;
        }
      },
      { signal },
    );
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (mobileNav.open && event.target instanceof Node && !mobileNav.contains(event.target)) {
          // Dismiss only the disclosure. Do not cancel the outside control's own action.
          mobileNav.open = false;
        }
      },
      { signal },
    );
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || !mobileNav.open) return;
        const focusWasInside = mobileNav.contains(document.activeElement);
        mobileNav.open = false;
        if (focusWasInside) {
          summary?.focus({ preventScroll: true });
          event.preventDefault();
        }
      },
      { signal },
    );
  }

  const wrap = document.querySelector<HTMLElement>('[data-nav-wrap]');
  const overlay = document.querySelector<HTMLElement>('[data-nav-overlay]');
  if (wrap && overlay) {
    const items = [...wrap.querySelectorAll<HTMLElement>('.nav-list--base [data-nav-item]')];
    const getActive = () => items.find((el) => el.getAttribute('aria-current') === 'page') ?? null;
    const stopClip = attachClipPill(wrap, overlay, items, signal, getActive);
    void document.fonts.ready.then(() => {
      if (!signal.aborted) {
        const active = getActive();
        if (active) {
          const w = wrap.offsetWidth;
          if (w > 0) {
            overlay.style.setProperty(
              '--clip-left',
              `${((active.offsetLeft / w) * 100).toFixed(3)}%`,
            );
            overlay.style.setProperty(
              '--clip-right',
              `${(((w - (active.offsetLeft + active.offsetWidth)) / w) * 100).toFixed(3)}%`,
            );
          }
        }
      }
    });

    const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
    for (const kbd of document.querySelectorAll<HTMLElement>('[data-cmd-key]')) {
      kbd.textContent = isMac ? '⌘K' : 'Ctrl K';
    }

    return stopClip;
  }
  return undefined;
});
