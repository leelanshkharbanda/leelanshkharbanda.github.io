import { gsap } from 'gsap';
import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

registerRouteLifecycle((signal) => {
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const cursor = document.querySelector<HTMLElement>('.playground-cursor');
  const magnets = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')];

  let lastX = -1;
  let lastY = -1;
  let hoveredCard: HTMLElement | null = null;

  const motionAllowed = () => fineHover.matches && !isMotionReduced();

  const magnetSetters = magnets.map((magnet) => {
    const proxy = { x: 0, y: 0 };
    const setX = gsap.quickTo(proxy, 'x', {
      duration: 0.35,
      ease: 'power3.out',
      onUpdate: () => magnet.style.setProperty('--magnet-x', `${proxy.x.toFixed(2)}px`),
    });
    const setY = gsap.quickTo(proxy, 'y', {
      duration: 0.35,
      ease: 'power3.out',
      onUpdate: () => magnet.style.setProperty('--magnet-y', `${proxy.y.toFixed(2)}px`),
    });
    return { magnet, setX, setY };
  });

  const resetMagnets = () => {
    for (const item of magnetSetters) {
      item.setX(0);
      item.setY(0);
    }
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
    if (!allowed) {
      resetMagnets();
      clearHoveredCard();
      cursor?.classList.remove('is-visible', 'is-active', 'is-pressed');
    }
  };

  for (const item of magnetSetters) {
    const { magnet, setX, setY } = item;
    magnet.addEventListener(
      'pointermove',
      (event) => {
        if (!motionAllowed()) return;
        const bounds = magnet.getBoundingClientRect();
        const rawX = (event.clientX - bounds.left - bounds.width / 2) * 0.16;
        const rawY = (event.clientY - bounds.top - bounds.height / 2) * 0.16;
        setX(Math.max(-9, Math.min(9, rawX)));
        setY(Math.max(-7, Math.min(7, rawY)));
      },
      { passive: true, signal },
    );
    const resetItem = () => {
      setX(0);
      setY(0);
    };
    magnet.addEventListener('pointerleave', resetItem, { signal });
    magnet.addEventListener('blur', resetItem, { signal });
  }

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
