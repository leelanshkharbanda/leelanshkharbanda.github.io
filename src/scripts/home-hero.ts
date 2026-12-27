import { gsap } from 'gsap';
import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

// Readable SSR headings never disappear after fonts or client navigation.
// The hand-drawn welcome is decorative and runs once per document, at Home's top.
let hasDrawnWelcome = false;

registerRouteLifecycle((signal) => {
  if (hasDrawnWelcome || isMotionReduced() || location.pathname !== '/' || location.hash) return;
  const hero = document.querySelector<HTMLElement>('.playground-hero');
  if (!hero || hero.getBoundingClientRect().bottom <= 0) return;
  const strokes = hero.querySelectorAll<SVGGeometryElement>('.hero-swoop path, .hero-bridge path');
  if (!strokes.length) return;
  hasDrawnWelcome = true;

  const ctx = gsap.context(() => {
    for (const path of strokes) {
      const isUnderline = path.closest('.hero-swoop') !== null;
      const len = Math.max(24, Math.ceil(path.getTotalLength?.() ?? 220));
      gsap.from(path, {
        strokeDashoffset: len,
        strokeDasharray: len,
        duration: isUnderline ? 0.65 : 0.38,
        delay: isUnderline ? 0.14 : 0.34,
        ease: 'power2.out',
        clearProps: 'strokeDashoffset,strokeDasharray',
      });
    }
  }, hero);

  const snapIfReduced = () => {
    if (isMotionReduced()) ctx.revert();
  };
  window.addEventListener('motion:change', snapIfReduced, { signal });
  return () => ctx.revert();
});
