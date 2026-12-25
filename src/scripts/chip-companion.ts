import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

const MOODS = ['curious', 'happy', 'wink', 'spark', 'sleepy'] as const;
type Mood = (typeof MOODS)[number];

const REST_RX = 12;
const REST_RY = -15;
const MAX_TILT_X = 9;
const MAX_TILT_Y = 11;
const MAX_EYE_X = 7.5;
const MAX_EYE_Y = 5;

interface Spring {
  value: number;
  velocity: number;
  target: number;
}

const makeSpring = (initial: number): Spring => ({
  value: initial,
  velocity: 0,
  target: initial,
});

const stepSpring = (s: Spring, dt: number, stiffness: number, damping: number): boolean => {
  const maxStep = 0.008;
  let remaining = Math.min(0.05, Math.max(0.001, dt));
  while (remaining > 0) {
    const h = Math.min(maxStep, remaining);
    const force = -stiffness * (s.value - s.target) - damping * s.velocity;
    s.velocity += force * h;
    s.value += s.velocity * h;
    remaining -= h;
  }
  if (Math.abs(s.value - s.target) < 0.015 && Math.abs(s.velocity) < 0.05) {
    s.value = s.target;
    s.velocity = 0;
    return true;
  }
  return false;
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function mountChipCompanion(chip: HTMLElement, signal?: AbortSignal): void {
  const stage = chip.closest<HTMLElement>('[data-chip-stage]');
  const trigger = chip.querySelector<HTMLButtonElement>('[data-chip-trigger]') ?? chip;
  const caption = stage?.querySelector<HTMLElement>('[data-chip-caption]');
  const statusEl = stage?.querySelector<HTMLElement>('[data-chip-status]');
  const moodLabel = stage?.querySelector<HTMLElement>('[data-chip-mood-label]');
  if (trigger instanceof HTMLButtonElement) trigger.hidden = false;
  if (caption) caption.hidden = false;

  const rx = makeSpring(REST_RX);
  const ry = makeSpring(REST_RY);
  const eyeX = makeSpring(0);
  const eyeY = makeSpring(0);
  const press = makeSpring(0);
  const eyeScale = makeSpring(1);
  const lightX = makeSpring(28);
  const lightY = makeSpring(22);

  let rafId = 0;
  let lastTime = 0;
  let blinkTimer = 0;
  let moodIndex = Math.max(0, MOODS.indexOf((chip.dataset.mood as Mood) ?? 'curious'));

  const apply = () => {
    chip.style.setProperty('--chip-rx', `${rx.value.toFixed(2)}deg`);
    chip.style.setProperty('--chip-ry', `${ry.value.toFixed(2)}deg`);
    chip.style.setProperty('--eye-x', `${eyeX.value.toFixed(2)}px`);
    chip.style.setProperty('--eye-y', `${eyeY.value.toFixed(2)}px`);
    chip.style.setProperty('--chip-press', `${press.value.toFixed(2)}px`);
    chip.style.setProperty('--eye-scale-y', `${eyeScale.value.toFixed(3)}`);
    chip.style.setProperty('--light-x', `${lightX.value.toFixed(1)}%`);
    chip.style.setProperty('--light-y', `${lightY.value.toFixed(1)}%`);
    stage?.style.setProperty('--shadow-x', `${(16 - (ry.value - REST_RY) * 0.85).toFixed(1)}px`);
    stage?.style.setProperty('--shadow-y', `${(26 + (rx.value - REST_RX) * 0.7).toFixed(1)}px`);
  };

  const resetInstant = () => {
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(blinkTimer);
    rafId = 0;
    blinkTimer = 0;
    rx.value = rx.target = REST_RX;
    ry.value = ry.target = REST_RY;
    eyeX.value = eyeX.target = 0;
    eyeY.value = eyeY.target = 0;
    press.value = press.target = 0;
    eyeScale.value = eyeScale.target = 1;
    lightX.value = lightX.target = 28;
    lightY.value = lightY.target = 22;
    apply();
  };

  const tick = (now: number) => {
    if (isMotionReduced()) {
      resetInstant();
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const settled = [
      stepSpring(rx, dt, 190, 22),
      stepSpring(ry, dt, 190, 22),
      stepSpring(eyeX, dt, 260, 24),
      stepSpring(eyeY, dt, 260, 24),
      stepSpring(press, dt, 520, 24),
      stepSpring(eyeScale, dt, 580, 28),
      stepSpring(lightX, dt, 160, 22),
      stepSpring(lightY, dt, 160, 22),
    ].every(Boolean);

    apply();

    if (settled) {
      rafId = 0;
    } else {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const wake = () => {
    if (isMotionReduced()) {
      resetInstant();
      return;
    }
    if (!rafId) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const setMood = (mood: Mood) => {
    chip.dataset.mood = mood;
    if (moodLabel) moodLabel.textContent = mood;
    if (statusEl) statusEl.textContent = `Microchip companion expression: ${mood}.`;
  };

  const react = () => {
    moodIndex = (moodIndex + 1) % MOODS.length;
    setMood(MOODS[moodIndex]!);
    if (isMotionReduced()) return;

    // Tactile ZIF-socket press + quick eye blink rebound
    press.value = 8;
    press.velocity = 85;
    press.target = 0;
    eyeScale.value = 1;
    eyeScale.velocity = 0;
    eyeScale.target = 0.16;
    window.clearTimeout(blinkTimer);
    blinkTimer = window.setTimeout(() => {
      eyeScale.target = 1;
      wake();
    }, 95);
    wake();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || isMotionReduced()) return;
    const rect = chip.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clamp((e.clientX - cx) / Math.max(260, window.innerWidth * 0.42), -1, 1);
    const dy = clamp((e.clientY - cy) / Math.max(220, window.innerHeight * 0.42), -1, 1);

    ry.target = REST_RY + dx * MAX_TILT_Y;
    rx.target = REST_RX - dy * MAX_TILT_X;
    eyeX.target = dx * MAX_EYE_X;
    eyeY.target = dy * MAX_EYE_Y;
    lightX.target = clamp(50 + dx * 42, 8, 92);
    lightY.target = clamp(50 + dy * 42, 8, 92);
    wake();
  };

  const onPointerLeave = () => {
    if (isMotionReduced()) return;
    rx.target = REST_RX;
    ry.target = REST_RY;
    eyeX.target = 0;
    eyeY.target = 0;
    lightX.target = 28;
    lightY.target = 22;
    wake();
  };

  const onFocus = () => {
    if (isMotionReduced()) return;
    rx.target = REST_RX - 3;
    ry.target = REST_RY + 5;
    eyeY.target = -1.5;
    wake();
  };

  const onMotionChange = () => {
    if (isMotionReduced()) resetInstant();
  };

  trigger.addEventListener('click', react, { signal });
  trigger.addEventListener('focus', onFocus, { signal });
  trigger.addEventListener('blur', onPointerLeave, { signal });
  window.addEventListener('pointermove', onPointerMove, { passive: true, signal });
  document.addEventListener('pointerleave', onPointerLeave, { signal });
  window.addEventListener('motion:change', onMotionChange, { signal });
  window.addEventListener('portfolio-motion-change', onMotionChange, { signal });
  window
    .matchMedia('(prefers-reduced-motion: reduce)')
    .addEventListener('change', onMotionChange, { signal });

  signal?.addEventListener('abort', () => {
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(blinkTimer);
    rafId = 0;
    blinkTimer = 0;
  });

  apply();
}

export function initChipCompanions(): void {
  registerRouteLifecycle((signal) => {
    const chip = document.querySelector<HTMLElement>('[data-chip-companion]');
    if (chip) mountChipCompanion(chip, signal);
  });
}
