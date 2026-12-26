import { gsap } from 'gsap';

/** Keep the original pointer easing without loading its animation library on reading-only routes. */
export function attachMagnets(
  magnets: HTMLElement[],
  signal: AbortSignal,
  motionAllowed: () => boolean,
): () => void {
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

  return resetMagnets;
}
