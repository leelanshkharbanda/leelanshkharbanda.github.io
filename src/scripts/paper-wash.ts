import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

registerRouteLifecycle((signal) => {
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const root = document.documentElement;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let rafId = 0;

  const setVars = (x: number, y: number) => {
    root.style.setProperty('--wash-x', `${x.toFixed(2)}%`);
    root.style.setProperty('--wash-y', `${y.toFixed(2)}%`);
  };

  const stop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = () => {
    currentX += (targetX - currentX) * 0.085;
    currentY += (targetY - currentY) * 0.085;
    setVars(currentX, currentY);
    if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
      rafId = requestAnimationFrame(tick);
    } else {
      currentX = targetX;
      currentY = targetY;
      setVars(currentX, currentY);
      rafId = 0;
    }
  };

  const schedule = () => {
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  const resetImmediate = () => {
    stop();
    targetX = 0;
    targetY = 0;
    currentX = 0;
    currentY = 0;
    setVars(0, 0);
  };

  const onMove = (event: PointerEvent) => {
    if (!finePointer.matches || isMotionReduced()) {
      resetImmediate();
      return;
    }
    const nx = event.clientX / Math.max(1, window.innerWidth) - 0.5;
    const ny = event.clientY / Math.max(1, window.innerHeight) - 0.5;
    targetX = nx * 16; // +-8% gentle atmospheric drift
    targetY = ny * 18; // +-9% gentle atmospheric drift
    schedule();
  };

  const onLeave = () => {
    targetX = 0;
    targetY = 0;
    if (isMotionReduced()) resetImmediate();
    else schedule();
  };

  document.addEventListener('pointermove', onMove, { passive: true, signal });
  document.documentElement.addEventListener('pointerleave', onLeave, { signal });
  window.addEventListener('blur', onLeave, { signal });
  window.addEventListener('motion:change', () => isMotionReduced() && resetImmediate(), { signal });
  finePointer.addEventListener('change', () => !finePointer.matches && resetImmediate(), {
    signal,
  });

  setVars(0, 0);

  return () => {
    stop();
    setVars(0, 0);
  };
});
