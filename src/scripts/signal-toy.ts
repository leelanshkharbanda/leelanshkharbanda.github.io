import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

type HandleName = 'transmitter' | 'receiver';
type PulseName = 'direct' | 'echo';
type Point = { x: number; y: number };
type PresetKey = 'los' | 'null' | 'multipath';

const PRESETS: Record<PresetKey, { tx: Point; rx: Point; wallY: number; gamma: number }> = {
  los: { tx: { x: 76, y: 135 }, rx: { x: 404, y: 135 }, wallY: 248, gamma: 0.08 },
  null: { tx: { x: 76, y: 152 }, rx: { x: 404, y: 152 }, wallY: 74, gamma: 0.92 },
  multipath: { tx: { x: 76, y: 158 }, rx: { x: 404, y: 158 }, wallY: 56, gamma: 0.88 },
};

const LAMBDA = 35.2;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const overlapArea = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

export function updateSignalToy(toy: HTMLElement, signal?: AbortSignal): void {
  const svg = toy.querySelector<SVGSVGElement>('.signal-toy__svg');
  const txHandle = toy.querySelector<SVGGElement>('[data-signal-handle="transmitter"]');
  const rxHandle = toy.querySelector<SVGGElement>('[data-signal-handle="receiver"]');
  const directPath = toy.querySelector<SVGPathElement>('[data-signal-path="direct"]');
  const echoPath = toy.querySelector<SVGPathElement>('[data-signal-path="echo"]');
  const bounce = toy.querySelector<SVGCircleElement>('[data-signal-bounce]');
  const wallBase = toy.querySelector<SVGPathElement>('[data-signal-wall-base]');
  const wallDash = toy.querySelector<SVGPathElement>('[data-signal-wall-dash]');
  const wallLabel = toy.querySelector<SVGTextElement>('[data-signal-wall-label]');
  if (!svg || !txHandle || !rxHandle || !directPath || !echoPath || !bounce) return;

  const directReadout = toy.querySelector<HTMLElement>('[data-toy-direct]');
  const echoReadout = toy.querySelector<HTMLElement>('[data-toy-echo]');
  const deltaEl = toy.querySelector<HTMLElement>('[data-toy-delta]');
  const gainEl = toy.querySelector<HTMLElement>('[data-toy-gain]');
  const pulseBtn = toy.querySelector<HTMLButtonElement>('[data-toy-pulse]');
  const resetBtn = toy.querySelector<HTMLButtonElement>('[data-toy-reset]');
  const audioBtn = toy.querySelector<HTMLButtonElement>('[data-toy-audio]');
  const pulseStatus = toy.querySelector<HTMLElement>('[data-toy-pulse-status]');
  const pulseInd = toy.querySelector<HTMLElement>('[data-toy-pulse-indicator]');
  const directPulse = toy.querySelector<SVGGElement>('[data-signal-pulse="direct"]');
  const echoPulse = toy.querySelector<SVGGElement>('[data-signal-pulse="echo"]');
  const legend = toy.querySelector<SVGGElement>('.signal-toy__legend');
  const scopeCanvas = toy.querySelector<HTMLCanvasElement>('[data-toy-scope]');
  const fdtdCanvas = toy.querySelector<HTMLCanvasElement>('[data-toy-fdtd]');

  for (const sel of [
    '.signal-toy__controls',
    '.signal-toy__drag-label',
    '.signal-toy__interactive-note',
    '#signal-toy-keyboard-help',
    '.signal-toy__presets',
    '.signal-toy__action-bar',
  ]) {
    const el = toy.querySelector<HTMLElement>(sel);
    if (el) el.hidden = false;
  }
  const staticNote = toy.querySelector<HTMLElement>('[data-toy-static-note]');
  if (staticNote) staticNote.hidden = true;
  toy.classList.add('has-signal-toy-controls');

  const coordinates = Array.from(
    toy.querySelectorAll<HTMLInputElement>('[data-toy-range], [data-toy-range-y]'),
    (input) => ({
      input,
      value: input.closest('label')?.querySelector('[data-control-value]'),
      handle: (input.dataset.toyRange ?? input.dataset.toyRangeY) as HandleName,
      axis: input.hasAttribute('data-toy-range-y') ? ('y' as const) : ('x' as const),
    }),
  );

  const initialTx = { x: 104, y: 104 };
  const initialRx = { x: 370, y: 82 };
  const state = {
    transmitter: { ...initialTx },
    receiver: { ...initialRx },
    wallY: 218,
    gamma: 0.85,
  };

  let active: HandleName | null = null;
  let activePointerId: number | null = null;
  let grabOffset: Point | null = null;
  let pulseFrame = 0;
  let scopeFrame = 0;
  let pulseFinishTimer = 0;
  let scopeStopTimer = 0;
  let pulseRunning = false;
  let scopePhase = 0;
  let audioEnabled = false;
  let audioCtx: AudioContext | null = null;

  const fdtdW = 120;
  const fdtdH = 68;
  const fdtdCurr = new Float32Array(fdtdW * fdtdH);
  const fdtdPrev = new Float32Array(fdtdW * fdtdH);
  const fdtdNext = new Float32Array(fdtdW * fdtdH);
  const fdtdCtx = fdtdCanvas?.getContext('2d');
  const fdtdImg = fdtdCtx ? fdtdCtx.createImageData(fdtdW, fdtdH) : null;

  const scopeCtx = scopeCanvas?.getContext('2d');
  const setupScope = () => {
    if (!scopeCanvas || !scopeCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    scopeCanvas.width = 480 * dpr;
    scopeCanvas.height = 80 * dpr;
    scopeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  setupScope();

  const metrics = () => {
    const tx = state.transmitter;
    const rx = state.receiver;
    const reflRxY = state.wallY * 2 - rx.y;
    const ratio = (state.wallY - tx.y) / (reflRxY - tx.y || 1);
    const bounceX = tx.x + (rx.x - tx.x) * ratio;
    const d1 = Math.hypot(rx.x - tx.x, rx.y - tx.y);
    const d2 =
      Math.hypot(bounceX - tx.x, state.wallY - tx.y) +
      Math.hypot(rx.x - bounceX, state.wallY - rx.y);
    const deltaD = Math.max(0, d2 - d1);
    const phase = (2 * Math.PI * deltaD) / LAMBDA + Math.PI;
    const a2 = state.gamma * (d1 / Math.max(1, d2));
    const mag = Math.hypot(1 + a2 * Math.cos(phase), a2 * Math.sin(phase));
    const rxDb = 20 * Math.log10(Math.max(0.01, mag));
    return { bounceX, d1, d2, deltaD, a2, rxDb };
  };

  const drawScope = (clearHard: boolean) => {
    if (!scopeCtx) return;
    const { d1, d2, deltaD, a2 } = metrics();
    if (clearHard) {
      scopeCtx.fillStyle = '#192743';
      scopeCtx.fillRect(0, 0, 480, 80);
    } else {
      scopeCtx.fillStyle = 'rgba(25, 39, 67, 0.24)';
      scopeCtx.fillRect(0, 0, 480, 80);
    }

    scopeCtx.strokeStyle = 'rgba(172, 192, 221, 0.22)';
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, 40);
    scopeCtx.lineTo(480, 40);
    scopeCtx.moveTo(86, 8);
    scopeCtx.lineTo(86, 72);
    scopeCtx.stroke();

    // h(tau) impulse stems on left inset (x: 12..78)
    const stemBase = 68;
    const echoX = clamp(24 + (deltaD / 140) * 48, 28, 76);
    scopeCtx.strokeStyle = '#ffdc63';
    scopeCtx.lineWidth = 2;
    scopeCtx.beginPath();
    scopeCtx.moveTo(22, stemBase);
    scopeCtx.lineTo(22, stemBase - 42);
    scopeCtx.moveTo(echoX, stemBase);
    scopeCtx.lineTo(echoX, stemBase - 42 * clamp(a2, 0.06, 1));
    scopeCtx.stroke();

    const delayRad = (2 * Math.PI * deltaD) / LAMBDA;
    scopeCtx.strokeStyle = '#75d6d2';
    scopeCtx.lineWidth = 1.75;
    scopeCtx.beginPath();
    for (let x = 94; x < 474; x += 2) {
      const t = (x - 94) * 0.055 - scopePhase;
      const yVal = Math.sin(t) + a2 * Math.sin(t - delayRad + Math.PI);
      const y = 40 - clamp(yVal, -1.9, 1.9) * 16;
      if (x === 94) scopeCtx.moveTo(x, y);
      else scopeCtx.lineTo(x, y);
    }
    scopeCtx.stroke();
    void d1;
    void d2;
  };

  const stepFdtd = (activePulse: boolean) => {
    if (!fdtdCtx || !fdtdImg) return;
    if (activePulse) {
      const sx = clamp(Math.round((state.transmitter.x / 480) * (fdtdW - 1)), 2, fdtdW - 3);
      const sy = clamp(Math.round((state.transmitter.y / 270) * (fdtdH - 1)), 2, fdtdH - 3);
      fdtdCurr[sy * fdtdW + sx] += Math.sin(scopePhase * 2.4) * 0.9;
    }
    const wallRow = clamp(Math.round((state.wallY / 270) * (fdtdH - 1)), 1, fdtdH - 2);
    for (let y = 1; y < fdtdH - 1; y += 1) {
      for (let x = 1; x < fdtdW - 1; x += 1) {
        const i = y * fdtdW + x;
        if (y === wallRow && state.gamma > 0.25) {
          fdtdNext[i] = 0;
          continue;
        }
        const lap =
          fdtdCurr[i - 1]! +
          fdtdCurr[i + 1]! +
          fdtdCurr[i - fdtdW]! +
          fdtdCurr[i + fdtdW]! -
          4 * fdtdCurr[i]!;
        fdtdNext[i] = (2 * fdtdCurr[i]! - fdtdPrev[i]! + 0.25 * lap) * 0.992;
      }
    }
    fdtdPrev.set(fdtdCurr);
    fdtdCurr.set(fdtdNext);
    const data = fdtdImg.data;
    for (let i = 0; i < fdtdW * fdtdH; i += 1) {
      const v = clamp(fdtdCurr[i]!, -1, 1);
      const p = i * 4;
      if (v >= 0) {
        data[p] = 117;
        data[p + 1] = 214;
        data[p + 2] = 210;
        data[p + 3] = Math.round(v * 180);
      } else {
        data[p] = 255;
        data[p + 1] = 133;
        data[p + 2] = 103;
        data[p + 3] = Math.round(-v * 180);
      }
    }
    fdtdCtx.putImageData(fdtdImg, 0, 0);
  };

  const emitDitherWave = (pt: Point, tone: 'direct' | 'echo', strength = 1.0, speed = 0.68) => {
    if (isMotionReduced()) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const screen = new DOMPoint(pt.x, pt.y).matrixTransform(ctm);
    window.dispatchEvent(
      new CustomEvent('dither:wave', {
        detail: {
          x: screen.x / Math.max(1, window.innerWidth),
          y: screen.y / Math.max(1, window.innerHeight),
          tone,
          strength,
          speed,
        },
      }),
    );
  };

  const stopScopeLoop = () => {
    window.cancelAnimationFrame(scopeFrame);
    window.clearTimeout(scopeStopTimer);
    scopeFrame = 0;
    scopeStopTimer = 0;
  };

  const runScopeBurst = (durationMs = 650) => {
    if (isMotionReduced()) {
      drawScope(true);
      return;
    }
    window.clearTimeout(scopeStopTimer);
    const tick = () => {
      scopePhase += 0.18;
      drawScope(false);
      if (pulseRunning) stepFdtd(true);
      scopeFrame = window.requestAnimationFrame(tick);
    };
    if (!scopeFrame) scopeFrame = window.requestAnimationFrame(tick);
    scopeStopTimer = window.setTimeout(() => {
      stopScopeLoop();
      fdtdCtx?.clearRect(0, 0, fdtdW, fdtdH);
      drawScope(true);
    }, durationMs);
  };

  const dismissCue = () => {
    toy.dataset.cueDismissed = 'true';
  };

  const layoutHandleLabels = () => {
    const txLabel = txHandle.querySelector<SVGTextElement>('.signal-toy__handle-label');
    const rxLabel = rxHandle.querySelector<SVGTextElement>('.signal-toy__handle-label');
    if (!txLabel || !rxLabel) return;
    txLabel.style.visibility = 'visible';
    rxLabel.style.visibility = 'visible';
    legend?.classList.remove('is-visible');
    txLabel.setAttribute('x', '0');
    txLabel.setAttribute('y', '0');
    rxLabel.setAttribute('x', '0');
    rxLabel.setAttribute('y', '0');
    const txRaw = txLabel.getBBox();
    const rxRaw = rxLabel.getBBox();
    const cands = (pt: Point, w: number, h: number) => {
      const cx = clamp(pt.x - w / 2, 8, 480 - w - 8);
      return [
        { x: cx, y: clamp(pt.y + 34, 8, 270 - h - 8), width: w, height: h },
        { x: cx, y: clamp(pt.y - 34 - h, 8, 270 - h - 8), width: w, height: h },
        {
          x: clamp(pt.x + 34, 8, 480 - w - 8),
          y: clamp(pt.y - h / 2, 8, 270 - h - 8),
          width: w,
          height: h,
        },
        {
          x: clamp(pt.x - 34 - w, 8, 480 - w - 8),
          y: clamp(pt.y - h / 2, 8, 270 - h - 8),
          width: w,
          height: h,
        },
        {
          x: clamp(pt.x + 24, 8, 480 - w - 8),
          y: clamp(pt.y + 28, 8, 270 - h - 8),
          width: w,
          height: h,
        },
        {
          x: clamp(pt.x - w - 24, 8, 480 - w - 8),
          y: clamp(pt.y + 28, 8, 270 - h - 8),
          width: w,
          height: h,
        },
        {
          x: clamp(pt.x + 24, 8, 480 - w - 8),
          y: clamp(pt.y - h - 28, 8, 270 - h - 8),
          width: w,
          height: h,
        },
        {
          x: clamp(pt.x - w - 24, 8, 480 - w - 8),
          y: clamp(pt.y - h - 28, 8, 270 - h - 8),
          width: w,
          height: h,
        },
      ];
    };
    const txC = cands(state.transmitter, txRaw.width, txRaw.height);
    const rxC = cands(state.receiver, rxRaw.width, rxRaw.height);
    const wall = { x: 0, y: state.wallY - 4, width: 480, height: 8 };
    const txCore = {
      x: state.transmitter.x - 15,
      y: state.transmitter.y - 15,
      width: 30,
      height: 30,
    };
    const rxCore = { x: state.receiver.x - 15, y: state.receiver.y - 15, width: 30, height: 30 };
    const txHit = {
      x: state.transmitter.x - 48,
      y: state.transmitter.y - 48,
      width: 96,
      height: 96,
    };
    const rxHit = { x: state.receiver.x - 48, y: state.receiver.y - 48, width: 96, height: 96 };
    const pts: Point[] = [];
    for (const p of [directPath, echoPath]) {
      const len = p.getTotalLength();
      for (let d = 24; d <= len - 24; d += 6) pts.push(p.getPointAtLength(d));
    }
    const hitsPath = (b: { x: number; y: number; width: number; height: number }) =>
      pts.some(
        (p) =>
          p.x >= b.x - 4 && p.x <= b.x + b.width + 4 && p.y >= b.y - 4 && p.y <= b.y + b.height + 4,
      );
    let bestCost = Number.POSITIVE_INFINITY;
    let bestTx = txC[0]!;
    let bestRx = rxC[0]!;
    txC.forEach((tc, ti) => {
      rxC.forEach((rc, ri) => {
        const tg = { x: tc.x - 4, y: tc.y - 4, width: tc.width + 8, height: tc.height + 8 };
        const rg = { x: rc.x - 4, y: rc.y - 4, width: rc.width + 8, height: rc.height + 8 };
        const cost =
          overlapArea(tg, rg) * 10_000 +
          (overlapArea(tc, wall) + overlapArea(rc, wall)) * 1_000 +
          (overlapArea(tc, txCore) + overlapArea(rc, rxCore)) * 5_000 +
          (overlapArea(tc, rxHit) + overlapArea(rc, txHit)) * 20_000 +
          (Number(hitsPath(tc)) + Number(hitsPath(rc))) * 4_000 +
          (ti + ri) * 10;
        if (cost < bestCost) {
          bestCost = cost;
          bestTx = tc;
          bestRx = rc;
        }
      });
    });
    txLabel.setAttribute('x', String(bestTx.x + txRaw.width / 2 - state.transmitter.x));
    txLabel.setAttribute('y', String(bestTx.y - txRaw.y - state.transmitter.y));
    rxLabel.setAttribute('x', String(bestRx.x + rxRaw.width / 2 - state.receiver.x));
    rxLabel.setAttribute('y', String(bestRx.y - rxRaw.y - state.receiver.y));
    const blocked =
      hitsPath(bestTx) ||
      hitsPath(bestRx) ||
      overlapArea(bestTx, wall) > 0 ||
      overlapArea(bestRx, wall) > 0 ||
      overlapArea(bestTx, txCore) > 0 ||
      overlapArea(bestRx, rxCore) > 0 ||
      overlapArea(bestTx, rxHit) > 0 ||
      overlapArea(bestRx, txHit) > 0 ||
      overlapArea(
        { x: bestTx.x - 4, y: bestTx.y - 4, width: bestTx.width + 8, height: bestTx.height + 8 },
        { x: bestRx.x - 4, y: bestRx.y - 4, width: bestRx.width + 8, height: bestRx.height + 8 },
      ) > 0;
    if (blocked) {
      txLabel.style.visibility = 'hidden';
      rxLabel.style.visibility = 'hidden';
      legend?.classList.add('is-visible');
    }
  };

  const draw = () => {
    const tx = state.transmitter;
    const rx = state.receiver;
    const { bounceX, d1, d2, deltaD, rxDb } = metrics();

    wallBase?.setAttribute('d', `M 28 ${state.wallY} L 452 ${state.wallY}`);
    wallDash?.setAttribute('d', `M 28 ${state.wallY} L 452 ${state.wallY}`);
    wallLabel?.setAttribute(
      'y',
      String(state.wallY < 130 ? state.wallY - 12 : Math.min(262, state.wallY + 26)),
    );

    txHandle.setAttribute('transform', `translate(${tx.x} ${tx.y})`);
    rxHandle.setAttribute('transform', `translate(${rx.x} ${rx.y})`);
    txHandle.dataset.x = String(Math.round(tx.x));
    txHandle.dataset.y = String(Math.round(tx.y));
    rxHandle.dataset.x = String(Math.round(rx.x));
    rxHandle.dataset.y = String(Math.round(rx.y));
    directPath.setAttribute('d', `M ${tx.x} ${tx.y} L ${rx.x} ${rx.y}`);
    echoPath.setAttribute('d', `M ${tx.x} ${tx.y} L ${bounceX} ${state.wallY} L ${rx.x} ${rx.y}`);
    bounce.setAttribute('cx', String(bounceX));
    bounce.setAttribute('cy', String(state.wallY));
    layoutHandleLabels();

    if (directReadout) directReadout.textContent = `${Math.round(d1)} units`;
    if (echoReadout) echoReadout.textContent = `${Math.round(d2)} units`;
    if (deltaEl) deltaEl.textContent = `Δτ ${(deltaD / 3).toFixed(1)}ns`;
    if (gainEl) gainEl.textContent = `RX ${rxDb >= 0 ? '+' : ''}${rxDb.toFixed(1)}dB`;

    for (const { input, value, handle, axis } of coordinates) {
      const current = String(Math.round(state[handle][axis]));
      input.value = current;
      if (value && value.textContent !== current) value.textContent = current;
    }
    drawScope(true);
  };

  const setIndicator = (s: string, label: string) => {
    if (pulseInd) {
      pulseInd.dataset.state = s;
      pulseInd.textContent = label;
    }
  };

  const cancelPulse = (message = '') => {
    window.cancelAnimationFrame(pulseFrame);
    window.clearTimeout(pulseFinishTimer);
    pulseFrame = 0;
    pulseFinishTimer = 0;
    pulseRunning = false;
    toy.dataset.pulse = 'idle';
    directPulse?.classList.remove('is-active');
    echoPulse?.classList.remove('is-active');
    rxHandle.classList.remove('is-receiving');
    setIndicator('idle', 'READY');
    if (pulseStatus) pulseStatus.textContent = message;
  };

  const playChirp = () => {
    if (!audioEnabled) return;
    const Ctor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx ??= new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    const { deltaD } = metrics();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880 + Math.min(440, deltaD * 3), now + 0.18);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  };

  const sendPulse = () => {
    if (!directPulse || !echoPulse) return;
    cancelPulse();
    const dLen = directPath.getTotalLength();
    const eLen = echoPath.getTotalLength();
    const dUnits = Math.round(dLen);
    const eUnits = Math.round(eLen);
    if (isMotionReduced()) {
      toy.dataset.pulse = 'static';
      setIndicator('static', 'PATH CHECK');
      if (pulseStatus)
        pulseStatus.textContent = `Path check: direct ${dUnits} units, reflected ${eUnits} units.`;
      drawScope(true);
      return;
    }
    const tracks = [
      {
        name: 'direct' as PulseName,
        path: directPath,
        group: directPulse,
        dots: [...directPulse.querySelectorAll<SVGCircleElement>('[data-pulse-offset]')],
        readout: directReadout,
        len: dLen,
        dur: Math.max(1, Math.round((dLen / 240) * 1000)),
        arrived: false,
      },
      {
        name: 'echo' as PulseName,
        path: echoPath,
        group: echoPulse,
        dots: [...echoPulse.querySelectorAll<SVGCircleElement>('[data-pulse-offset]')],
        readout: echoReadout,
        len: eLen,
        dur: Math.max(1, Math.round((eLen / 240) * 1000)),
        arrived: false,
      },
    ];
    for (const t of tracks) {
      t.group.classList.add('is-active');
      for (const dot of t.dots) {
        const pt = t.path.getPointAtLength(0);
        dot.setAttribute('cx', String(pt.x));
        dot.setAttribute('cy', String(pt.y));
      }
    }
    toy.dataset.pulse = 'running';
    setIndicator('running', 'PULSE / TX → RX');
    if (pulseStatus)
      pulseStatus.textContent = `Pulse sent. Direct ${dUnits} units, reflected ${eUnits} units.`;
    playChirp();
    emitDitherWave(state.transmitter, 'direct', 1.0, 0.72);
    fdtdCurr.fill(0);
    fdtdPrev.fill(0);
    pulseRunning = true;
    const started = performance.now();
    runScopeBurst(Math.max(...tracks.map((t) => t.dur)) + 450);

    const step = (now: number) => {
      if (!pulseRunning) return;
      if (isMotionReduced()) {
        cancelPulse('Pulse stopped because motion is reduced.');
        return;
      }
      const elapsed = now - started;
      let done = true;
      for (const t of tracks) {
        const p = clamp(elapsed / t.dur, 0, 1);
        for (const dot of t.dots) {
          const off = Number(dot.dataset.pulseOffset ?? 0);
          const pt = t.path.getPointAtLength(clamp(p * t.len - off, 0, t.len));
          dot.setAttribute('cx', String(pt.x));
          dot.setAttribute('cy', String(pt.y));
        }
        if (p >= 1 && !t.arrived) {
          t.arrived = true;
          t.group.classList.remove('is-active');
          rxHandle.classList.remove('is-receiving');
          void rxHandle.getBoundingClientRect().width;
          rxHandle.classList.add('is-receiving');
          emitDitherWave(
            state.receiver,
            t.name,
            t.name === 'echo' ? 0.95 : 0.88,
            t.name === 'echo' ? 0.58 : 0.66,
          );
          const label = t.name === 'direct' ? 'Direct' : 'Reflected';
          setIndicator(t.name, `${label.toUpperCase()} / RX`);
          if (pulseStatus)
            pulseStatus.textContent = `${label} pulse received in this illustrative sketch.`;
        }
        if (p < 1) done = false;
      }
      if (done) {
        pulseRunning = false;
        pulseFrame = 0;
        toy.dataset.pulse = 'received';
        pulseFinishTimer = window.setTimeout(() => {
          if (toy.dataset.pulse !== 'received') return;
          toy.dataset.pulse = 'complete';
          setIndicator('complete', 'RX / BOTH');
        }, 720);
        return;
      }
      pulseFrame = window.requestAnimationFrame(step);
    };
    pulseFrame = window.requestAnimationFrame(step);
  };

  const tickReadouts = () => {
    if (isMotionReduced()) return;
    for (const r of [directReadout, echoReadout]) {
      if (!r) continue;
      r.classList.remove('is-ticking');
      void r.offsetWidth;
      r.classList.add('is-ticking');
    }
  };

  for (const r of [directReadout, echoReadout]) {
    if (!r) continue;
    const clearTick = (e: AnimationEvent) => {
      if (e.animationName === 'signal-readout-tick') r.classList.remove('is-ticking');
    };
    r.addEventListener('animationend', clearTick, { signal });
    r.addEventListener('animationcancel', clearTick, { signal });
  }

  const presetButtons = [...toy.querySelectorAll<HTMLButtonElement>('[data-toy-preset]')];
  let selectedPreset: PresetKey | null = null;
  const syncPreset = (key: PresetKey | null) => {
    if (key === selectedPreset) return;
    selectedPreset = key;
    for (const button of presetButtons)
      button.setAttribute('aria-pressed', String(button.dataset.toyPreset === key));
    // Keep native Back and related project links faithful to the named finding.
    // A hand-adjusted sketch is no longer that preset; do not claim to reproduce it.
    const url = new URL(window.location.href);
    const set = (url: URL) =>
      key ? url.searchParams.set('sketch', key) : url.searchParams.delete('sketch');
    set(url);
    if (key) url.hash = 'channel-sketch';
    window.history.replaceState(window.history.state, '', url);
    for (const link of toy
      .closest('.sketch-band')
      ?.querySelectorAll<HTMLAnchorElement>('[data-sketch-related]') ?? []) {
      const target = new URL(link.href);
      set(target);
      link.href = target.pathname + target.search + target.hash;
    }
  };
  const moveHandle = (name: HandleName, point: Point) => {
    cancelPulse();
    dismissCue();
    const candidate = { x: clamp(point.x, 48, 432), y: clamp(point.y, 54, 166) };
    const other = state[name === 'transmitter' ? 'receiver' : 'transmitter'];
    if (Math.hypot(candidate.x - other.x, candidate.y - other.y) < 144) {
      draw();
      return;
    }
    syncPreset(null);
    state[name] = candidate;
    draw();
    runScopeBurst(350);
    tickReadouts();
  };

  const pointerPos = (e: PointerEvent): Point | null => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  };

  const bindHandle = (name: HandleName, el: SVGGElement) => {
    el.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || !e.isPrimary || active) return;
        const pt = pointerPos(e);
        if (!pt) return;
        dismissCue();
        toy
          .querySelector<HTMLInputElement>(`[data-toy-range="${name}"]`)
          ?.focus({ preventScroll: true });
        active = name;
        activePointerId = e.pointerId;
        grabOffset = { x: state[name].x - pt.x, y: state[name].y - pt.y };
        el.setPointerCapture(e.pointerId);
        el.classList.add('is-dragging');
        e.preventDefault();
      },
      { signal },
    );
    el.addEventListener(
      'pointermove',
      (e) => {
        if (active !== name || activePointerId !== e.pointerId || !e.isPrimary || !grabOffset)
          return;
        const pt = pointerPos(e);
        if (pt) moveHandle(name, { x: pt.x + grabOffset.x, y: pt.y + grabOffset.y });
      },
      { signal },
    );
    const release = (e: PointerEvent) => {
      if (active !== name || activePointerId !== e.pointerId) return;
      active = null;
      activePointerId = null;
      grabOffset = null;
      el.classList.remove('is-dragging');
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    el.addEventListener('pointerup', release, { signal });
    el.addEventListener('pointercancel', release, { signal });
    el.addEventListener('lostpointercapture', release, { signal });
  };

  bindHandle('transmitter', txHandle);
  bindHandle('receiver', rxHandle);

  toy
    .querySelectorAll<HTMLInputElement>('[data-toy-range], [data-toy-range-y]')
    .forEach((input) => {
      const isY = input.hasAttribute('data-toy-range-y');
      const name = (isY ? input.dataset.toyRangeY : input.dataset.toyRange) as HandleName;
      input.addEventListener(
        'input',
        () =>
          moveHandle(
            name,
            isY
              ? { ...state[name], y: Number(input.value) }
              : { ...state[name], x: Number(input.value) },
          ),
        { signal },
      );
      input.addEventListener(
        'keydown',
        (e) => {
          const min = isY ? 54 : 48;
          const max = isY ? 166 : 432;
          if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            input.value = String(e.key === 'Home' ? min : max);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            return;
          }
          if (
            e.key === 'ArrowUp' ||
            e.key === 'ArrowDown' ||
            e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight'
          ) {
            e.preventDefault();
          }
          const delta = isY
            ? e.key === 'ArrowUp'
              ? -10
              : e.key === 'ArrowDown'
                ? 10
                : 0
            : e.key === 'ArrowLeft'
              ? -10
              : e.key === 'ArrowRight'
                ? 10
                : 0;
          if (delta) {
            e.preventDefault();
            input.value = String(clamp((isY ? state[name].y : state[name].x) + delta, min, max));
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        },
        { signal },
      );
    });

  const setPreset = (key: PresetKey, interactive = true) => {
    const preset = PRESETS[key];
    cancelPulse();
    state.transmitter = { ...preset.tx };
    state.receiver = { ...preset.rx };
    state.wallY = preset.wallY;
    state.gamma = preset.gamma;
    syncPreset(key);
    draw();
    if (!interactive) return;
    dismissCue();
    runScopeBurst(450);
    tickReadouts();
    emitDitherWave(state.transmitter, preset.gamma > 0.5 ? 'echo' : 'direct', 0.65, 0.64);
  };
  for (const btn of presetButtons) {
    const key = btn.dataset.toyPreset as PresetKey;
    if (Object.hasOwn(PRESETS, key))
      btn.addEventListener('click', () => setPreset(key), { signal });
  }
  const restored = new URLSearchParams(location.search).get('sketch');
  if (restored && Object.hasOwn(PRESETS, restored)) setPreset(restored as PresetKey, false);

  const resetChannel = () => {
    cancelPulse('Channel reset.');
    state.transmitter = { ...initialTx };
    state.receiver = { ...initialRx };
    state.wallY = 218;
    state.gamma = 0.85;
    syncPreset(null);
    draw();
    tickReadouts();
  };

  pulseBtn?.addEventListener('click', sendPulse, { signal });
  resetBtn?.addEventListener('click', resetChannel, { signal });
  audioBtn?.addEventListener(
    'click',
    () => {
      audioEnabled = !audioEnabled;
      audioBtn.setAttribute('aria-pressed', audioEnabled ? 'true' : 'false');
      audioBtn.textContent = audioEnabled ? 'AUDIO: ON' : 'AUDIO: OFF';
      if (audioEnabled) playChirp();
    },
    { signal },
  );

  window.addEventListener('signal:pulse', sendPulse, { signal });
  window.addEventListener(
    'keydown',
    (e) => {
      if (!toy.matches(':hover, :focus-within')) return;
      if (e.key === 'r' || e.key === 'R') {
        if (
          document.activeElement instanceof HTMLInputElement &&
          document.activeElement.type === 'search'
        )
          return;
        e.preventDefault();
        resetChannel();
      } else if (e.code === 'Space' && !(document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault();
        sendPulse();
      }
    },
    { signal },
  );

  const stopMotion = () => {
    stopScopeLoop();
    fdtdCtx?.clearRect(0, 0, fdtdW, fdtdH);
    if (pulseRunning || toy.dataset.pulse === 'received') {
      cancelPulse('Pulse stopped because motion is reduced.');
    }
    drawScope(true);
  };

  window
    .matchMedia('(prefers-reduced-motion: reduce)')
    .addEventListener('change', stopMotion, { signal });
  window.addEventListener('motion:change', stopMotion, { signal });
  window.addEventListener('portfolio-motion-change', stopMotion, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && pulseRunning) {
        stopScopeLoop();
        cancelPulse('Pulse stopped while the page was hidden.');
      }
    },
    { signal },
  );
  window.addEventListener(
    'resize',
    () => {
      setupScope();
      cancelPulse();
      draw();
    },
    { passive: true, signal },
  );

  void document.fonts.ready.then(() => {
    if (!signal?.aborted) draw();
  });
  draw();

  signal?.addEventListener('abort', () => {
    stopScopeLoop();
    cancelPulse();
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close();
      audioCtx = null;
    }
  });
}

export function initSignalToys(): void {
  registerRouteLifecycle((signal) => {
    const toy = document.querySelector<HTMLElement>('[data-signal-toy]');
    if (toy) updateSignalToy(toy, signal);
  });
}
