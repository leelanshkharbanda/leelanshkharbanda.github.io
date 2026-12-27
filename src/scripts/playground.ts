import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

registerRouteLifecycle((signal) => {
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Project reading and signal inspection use the native pointer. Keep the
  // playful follower on the cover and other pages, including route revisits.
  const isCaseStudy = document.querySelector('.case-study') !== null;
  const cursor = isCaseStudy ? null : document.querySelector<HTMLElement>('.playground-cursor');
  const tracksPointer = cursor !== null || document.querySelector('[data-project-card]') !== null;
  const magnets = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')];

  let lastX = -1;
  let lastY = -1;
  let hoveredCard: HTMLElement | null = null;

  const motionAllowed = () => fineHover.matches && !isMotionReduced();

  let resetMagnets: () => void = () => {};
  let magnetsRequested = false;
  const connectMagnets = () => {
    if (magnetsRequested || !magnets.length || !motionAllowed()) return;
    magnetsRequested = true;
    void import('./magnetic-controls').then(({ attachMagnets }) => {
      if (!signal.aborted) resetMagnets = attachMagnets(magnets, signal, motionAllowed);
    });
  };

  const clearHoveredCard = () => {
    if (hoveredCard) {
      hoveredCard.classList.remove('is-hovered');
      hoveredCard = null;
    }
  };

  const syncPointerTarget = () => {
    if (!motionAllowed() || lastX < 0 || lastY < 0) return;
    const hit = document.elementFromPoint(lastX, lastY);
    if (cursor) {
      cursor.classList.toggle(
        'is-active',
        Boolean(hit?.closest('a, button, summary, [role="slider"]')),
      );
    }
    const nextCard = hit?.closest<HTMLElement>('[data-project-card]') ?? null;
    if (nextCard !== hoveredCard) {
      hoveredCard?.classList.remove('is-hovered');
      hoveredCard = nextCard;
      hoveredCard?.classList.add('is-hovered');
    }
  };

  const syncMotion = () => {
    const allowed = motionAllowed();
    document.documentElement.classList.toggle('has-playground-motion', allowed);
    if (allowed) connectMagnets();
    else {
      resetMagnets();
      clearHoveredCard();
      cursor?.classList.remove('is-visible', 'is-active', 'is-pressed');
    }
  };

  if (tracksPointer) {
    document.addEventListener(
      'pointermove',
      (event) => {
        lastX = event.clientX;
        lastY = event.clientY;
        if (!motionAllowed()) return;
        if (cursor) {
          cursor.style.transform = `translate3d(${lastX}px, ${lastY}px, 0)`;
          cursor.classList.add('is-visible');
        }
        syncPointerTarget();
      },
      { passive: true, signal },
    );

    window.addEventListener('scroll', syncPointerTarget, { passive: true, signal });
  }

  if (cursor) {
    document.addEventListener('pointerdown', () => cursor.classList.add('is-pressed'), {
      passive: true,
      signal,
    });
    document.addEventListener('pointerup', () => cursor.classList.remove('is-pressed'), {
      passive: true,
      signal,
    });
    document.documentElement.addEventListener(
      'pointerleave',
      () => {
        cursor.classList.remove('is-visible');
        clearHoveredCard();
      },
      { signal },
    );
  }

  fineHover.addEventListener('change', syncMotion, { signal });
  reducedQuery.addEventListener('change', syncMotion, { signal });
  window.addEventListener('motion:change', syncMotion, { signal });

  const mo = new MutationObserver(syncMotion);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-motion-reduced'],
  });

  window.addEventListener(
    'blur',
    () => {
      resetMagnets();
      clearHoveredCard();
      cursor?.classList.remove('is-visible', 'is-pressed');
    },
    { signal },
  );

  for (const scroller of document.querySelectorAll<HTMLElement>('[data-visual-scroll]')) {
    scroller.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'ArrowRight') scroller.scrollLeft += 64;
        else if (event.key === 'ArrowLeft') scroller.scrollLeft -= 64;
        else return;
        event.preventDefault();
      },
      { signal },
    );
  }

  syncMotion();

  return () => {
    mo.disconnect();
    resetMagnets();
    clearHoveredCard();
  };
});
