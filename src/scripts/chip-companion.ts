import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

const MOODS = ['curious', 'happy', 'wink', 'spark', 'sleepy'] as const;
type Mood = (typeof MOODS)[number];

const MOOD_META: Record<
  Mood,
  { rx: number; ry: number; rz: number; sticker: string; hop: number; blinkMs: number }
> = {
  curious: { rx: 12, ry: -15, rz: -2, sticker: 'hi!', hop: -6, blinkMs: 90 },
  happy: { rx: 8, ry: -10, rz: 1.5, sticker: 'yay!', hop: -16, blinkMs: 75 },
  wink: { rx: 11, ry: -21, rz: 5.5, sticker: 'heh', hop: -10, blinkMs: 110 },
  spark: { rx: 5, ry: -12, rz: -4.5, sticker: 'whoa', hop: -19, blinkMs: 65 },
  sleepy: { rx: 18, ry: -11, rz: -5.5, sticker: 'zzz', hop: 3, blinkMs: 170 },
};

const REST_RX = 12;
const REST_RY = -15;
const REST_RZ = -2;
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
  const countEl = stage?.querySelector<HTMLElement>('.chip-caption__hint');
  const stickerEl = chip.querySelector<HTMLElement>('[data-chip-sticker]');
  if (trigger instanceof HTMLButtonElement) trigger.hidden = false;
  if (caption) caption.hidden = false;

  const rx = makeSpring(REST_RX);
  const ry = makeSpring(REST_RY);
  const rz = makeSpring(REST_RZ);
  const eyeX = makeSpring(0);
  const eyeY = makeSpring(0);
  const press = makeSpring(0);
  const eyeScale = makeSpring(1);
  const lightX = makeSpring(28);
  const lightY = makeSpring(22);

  let rafId = 0;
  let lastTime = 0;
  let blinkTimer = 0;
  let burstTimer = 0;
  let greetTimer = 0;
  let lastTapAt = 0;
  let rapidTaps = 0;
  let heldPointer: number | null = null;
  let moodIndex = Math.max(0, MOODS.indexOf((chip.dataset.mood as Mood) ?? 'curious'));
  let restPose = MOOD_META[MOODS[moodIndex]!];

  const apply = () => {
    chip.style.setProperty('--chip-rx', `${rx.value.toFixed(2)}deg`);
    chip.style.setProperty('--chip-ry', `${ry.value.toFixed(2)}deg`);
    chip.style.setProperty('--chip-rz', `${rz.value.toFixed(2)}deg`);
    chip.style.setProperty('--eye-x', `${eyeX.value.toFixed(2)}px`);
    chip.style.setProperty('--eye-y', `${eyeY.value.toFixed(2)}px`);
    chip.style.setProperty('--chip-press', `${press.value.toFixed(2)}px`);
    chip.style.setProperty('--eye-scale-y', `${eyeScale.value.toFixed(3)}`);
    chip.style.setProperty('--light-x', `${lightX.value.toFixed(1)}%`);
    chip.style.setProperty('--light-y', `${lightY.value.toFixed(1)}%`);
    const lift = clamp(-press.value / 18, -0.35, 1);
    stage?.style.setProperty('--shadow-x', `${(16 - (ry.value - REST_RY) * 0.9).toFixed(1)}px`);
    stage?.style.setProperty(
      '--shadow-y',
      `${(28 + (rx.value - REST_RX) * 0.75 + lift * 10).toFixed(1)}px`,
    );
    stage?.style.setProperty('--shadow-scale', `${(1 - press.value * 0.012).toFixed(3)}`);
  };

  const resetInstant = () => {
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(blinkTimer);
    window.clearTimeout(burstTimer);
    window.clearTimeout(greetTimer);
    rafId = 0;
    blinkTimer = 0;
    burstTimer = 0;
    greetTimer = 0;
    heldPointer = null;
    stage?.classList.remove('is-bursting', 'is-delighted');
    rx.value = rx.target = restPose.rx;
    ry.value = ry.target = restPose.ry;
    rz.value = rz.target = restPose.rz;
    eyeX.value = eyeX.target = 0;
    eyeY.value = eyeY.target = 0;
    press.value = press.target = 0;
    eyeScale.value = eyeScale.target = 1;
    lightX.value = lightX.target = 28;
    lightY.value = lightY.target = 22;
    for (const spring of [rx, ry, rz, eyeX, eyeY, press, eyeScale, lightX, lightY]) {
      spring.velocity = 0;
    }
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
      stepSpring(rx, dt, 190, 20),
      stepSpring(ry, dt, 190, 20),
      stepSpring(rz, dt, 210, 19),
      stepSpring(eyeX, dt, 260, 24),
      stepSpring(eyeY, dt, 260, 24),
      stepSpring(press, dt, 420, 20),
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

  const triggerBurst = (delighted = false) => {
    if (!stage || isMotionReduced()) return;
    // Each new mood selects a different burst. No forced layout or restart of
    // the physical spring is needed when another expression is chosen.
    stage.classList.add('is-bursting');
    stage.classList.toggle('is-delighted', delighted);
    window.clearTimeout(burstTimer);
    burstTimer = window.setTimeout(() => {
      stage.classList.remove('is-bursting', 'is-delighted');
    }, 980);
  };

  const setMood = (mood: Mood) => {
    restPose = MOOD_META[mood];
    chip.dataset.mood = mood;
    if (stage) stage.dataset.mood = mood;
    if (moodLabel) moodLabel.textContent = mood;
    if (countEl) countEl.textContent = `mood ${moodIndex + 1}/${MOODS.length}`;
    if (stickerEl) stickerEl.textContent = restPose.sticker;
    if (statusEl) statusEl.textContent = `Microchip companion expression: ${mood}.`;
  };

  const stopGreeting = () => {
    window.clearTimeout(greetTimer);
    greetTimer = 0;
  };

  const pressDown = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || isMotionReduced()) return;
    stopGreeting();
    heldPointer = event.pointerId;
    press.target = 7;
    press.velocity = clamp(press.velocity + 62, -120, 150);
    wake();
  };

  const releasePress = (event?: PointerEvent) => {
    if (heldPointer === null || (event && event.pointerId !== heldPointer)) return;
    heldPointer = null;
    press.target = 0;
    wake();
  };

  const react = (event: MouseEvent) => {
    stopGreeting();
    const now = performance.now();
    rapidTaps = now - lastTapAt < 650 ? rapidTaps + 1 : 1;
    lastTapAt = now;
    const delighted = rapidTaps >= 3;
    if (delighted) rapidTaps = 0;

    moodIndex = (moodIndex + 1) % MOODS.length;
    const nextMood = MOODS[moodIndex]!;
    setMood(nextMood);
    if (isMotionReduced() || event.detail === 0) {
      resetInstant();
      return;
    }

    // Retain the current position and momentum when the held socket releases.
    // Fast repeated taps retarget the same spring, never teleport the chip.
    rx.target = restPose.rx;
    ry.target = restPose.ry;
    rz.target = restPose.rz;
    heldPointer = null;
    press.target = 0;
    const lift = 108 + Math.max(0, -restPose.hop) * 3 + (delighted ? 24 : 0);
    press.velocity = clamp(press.velocity - lift, -230, 150);
    rz.velocity += delighted ? 140 : nextMood === 'wink' ? 90 : nextMood === 'spark' ? -95 : 55;
    eyeScale.target = 0.14;
    window.clearTimeout(blinkTimer);
    blinkTimer = window.setTimeout(() => {
      eyeScale.target = 1;
      wake();
    }, restPose.blinkMs);
    triggerBurst(delighted);
    wake();
  };

  const greet = () => {
    if (isMotionReduced()) return;
    // Brief one-shot hello tilt & blink as it meets you; settles well before idle checks
    greetTimer = window.setTimeout(() => {
      if (signal?.aborted || isMotionReduced()) return;
      rz.velocity -= 58;
      rx.velocity -= 42;
      eyeScale.target = 0.18;
      blinkTimer = window.setTimeout(() => {
        if (signal?.aborted || isMotionReduced()) return;
        eyeScale.target = 1;
        wake();
      }, 90);
      wake();
    }, 180);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || isMotionReduced()) return;
    const rect = chip.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clamp((e.clientX - cx) / Math.max(260, window.innerWidth * 0.42), -1, 1);
    const dy = clamp((e.clientY - cy) / Math.max(220, window.innerHeight * 0.42), -1, 1);

    ry.target = restPose.ry + dx * MAX_TILT_Y;
    rx.target = restPose.rx - dy * MAX_TILT_X;
    rz.target = restPose.rz + dx * 2.2;
    eyeX.target = dx * MAX_EYE_X;
    eyeY.target = dy * MAX_EYE_Y;
    lightX.target = clamp(50 + dx * 44, 8, 92);
    lightY.target = clamp(50 + dy * 44, 8, 92);
    wake();
  };

  const onPointerLeave = () => {
    releasePress();
    if (isMotionReduced()) return;
    rx.target = restPose.rx;
    ry.target = restPose.ry;
    rz.target = restPose.rz;
    eyeX.target = 0;
    eyeY.target = 0;
    lightX.target = 28;
    lightY.target = 22;
    wake();
  };

  const onFocus = () => {
    if (isMotionReduced()) return;
    rx.target = restPose.rx - 3.5;
    ry.target = restPose.ry + 5;
    rz.target = restPose.rz + 2;
    eyeY.target = -1.5;
    wake();
  };

  const onMotionChange = () => {
    if (isMotionReduced()) resetInstant();
  };

  trigger.addEventListener('pointerdown', pressDown, { signal });
  window.addEventListener('pointerup', releasePress, { passive: true, signal });
  window.addEventListener('pointercancel', releasePress, { passive: true, signal });
  window.addEventListener('blur', () => releasePress(), { signal });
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
    window.clearTimeout(burstTimer);
    window.clearTimeout(greetTimer);
    rafId = 0;
    blinkTimer = 0;
    burstTimer = 0;
    greetTimer = 0;
  });

  if (stage) stage.dataset.mood = MOODS[moodIndex]!;
  apply();
  greet();
}

export function initChipCompanions(): void {
  registerRouteLifecycle((signal) => {
    const chip = document.querySelector<HTMLElement>('[data-chip-companion]');
    if (chip) mountChipCompanion(chip, signal);
  });
}

export function mountChipSnapshot(wrap: HTMLElement, signal?: AbortSignal): void {
  const shutter = wrap.querySelector<HTMLButtonElement>('[data-snap-shutter]');
  const moodEl = wrap.querySelector<HTMLElement>('[data-snap-mood]');
  const frameEl = wrap.querySelector<HTMLElement>('[data-snap-frame]');
  const statusEl = wrap.querySelector<HTMLElement>('[data-snap-status]');
  if (!shutter) return;
  shutter.hidden = false;

  let index = Math.max(0, MOODS.indexOf((wrap.dataset.mood as Mood) ?? 'curious'));
  let devTimer = 0;

  const snap = () => {
    index = (index + 1) % MOODS.length;
    const mood = MOODS[index]!;
    const frame = String(index + 1).padStart(2, '0');
    wrap.dataset.mood = mood;
    wrap.dataset.frame = String(index + 1);
    if (moodEl) moodEl.textContent = mood;
    if (frameEl) frameEl.textContent = `tasveer #${frame}/0${MOODS.length}`;
    if (statusEl) statusEl.textContent = `Instant photo expression: ${mood}.`;

    if (isMotionReduced()) return;
    wrap.classList.remove('is-developing');
    void wrap.offsetWidth;
    wrap.classList.add('is-developing');
    window.clearTimeout(devTimer);
    devTimer = window.setTimeout(() => {
      wrap.classList.remove('is-developing');
    }, 820);
  };

  shutter.addEventListener('click', snap, { signal });
  signal?.addEventListener('abort', () => {
    window.clearTimeout(devTimer);
    wrap.classList.remove('is-developing');
  });
}

export function initChipSnapshots(): void {
  registerRouteLifecycle((signal) => {
    const wrap = document.querySelector<HTMLElement>('[data-chip-snapshot]');
    if (wrap) mountChipSnapshot(wrap, signal);
  });
}
