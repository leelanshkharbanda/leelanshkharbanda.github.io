import { readFindingParameter, syncFindingUrl } from '../lib/finding-url';
import { ANOMALY_PRESETS, type AnomalyPresetId } from '../lib/trace-presets';
import {
  SIGNAL_STAGES,
  clampStageIndex,
  formatStagePosition,
  generateConstellationPoints,
  getSignalSnapshot,
  projectConstellationPoint,
} from '../lib/signal-model';

/** One static instrument progressively enables its controls without a framework runtime. */
export function enableTrace(root: HTMLElement): () => void {
  const query = <T extends Element = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!;
  const all = <T extends Element = HTMLElement>(selector: string) => [
    ...root.querySelectorAll<T>(selector),
  ];
  const params = new URLSearchParams(location.search);
  const selectedPreset = readFindingParameter(params, 'preset');
  const selectedStage = readFindingParameter(params, 'stage');
  let preset: AnomalyPresetId = selectedPreset ?? 'default';
  let stageIndex = Number(selectedStage ?? 0);
  if (preset !== 'default' && stageIndex === 0) stageIndex = 1;
  let hovered: number | null = null;
  let pinned: number | null = null;
  let points = getSignalSnapshot().points;

  const previous = query<HTMLButtonElement>('[data-trace-action="previous"]');
  const next = query<HTMLButtonElement>('[data-trace-action="next"]');
  const reset = query<HTMLButtonElement>('[data-trace-action="reset"]');
  const scrubber = query<HTMLInputElement>('[data-trace-scrubber]');
  const presetButtons = all<HTMLButtonElement>('[data-trace-preset]');
  const rows = all('.trace-inspector__stage-row');
  const nodes = all<SVGGElement>('.trace-inspector__path-node');
  const circles = all<SVGCircleElement>('.trace-inspector__point');
  const svg = query<SVGSVGElement>('.trace-inspector__svg');
  const plot = query<SVGGElement>('.trace-inspector__constellation');
  const crosshair = query<SVGGElement>('.trace-inspector__crosshair');
  const [vertical, horizontal] = [...crosshair.querySelectorAll('line')];
  const halo = crosshair.querySelector('circle')!;
  const hud = query('.trace-inspector__hud');
  const announcement = query('[data-trace-announcement]');
  const events = new AbortController();
  const options = { signal: events.signal };

  function setText(selector: string, value: string) {
    query(selector).textContent = value;
  }

  function inspect() {
    const selected = hovered ?? pinned;
    const point = selected === null ? null : points[selected];
    // Don't regenerate data or touch the readout for a pointer move.
    circles.forEach((circle, idx) => {
      const active = idx === selected;
      circle.classList.toggle('trace-inspector__point--selected', active);
      circle.setAttribute('r', active ? '5' : '3.5');
    });
    crosshair.setAttribute('visibility', point ? 'visible' : 'hidden');
    hud.hidden = !point;
    if (!point) {
      hud.textContent = '';
      return;
    }
    const { x, y } = projectConstellationPoint(point, 220);
    vertical!.setAttribute('x1', String(x));
    vertical!.setAttribute('x2', String(x));
    horizontal!.setAttribute('y1', String(y));
    horizontal!.setAttribute('y2', String(y));
    halo.setAttribute('cx', String(x));
    halo.setAttribute('cy', String(y));
    const err = Math.hypot(point.x - point.idealX, point.y - point.idealY);
    const evm = 20 * Math.log10(Math.max(0.001, err / Math.SQRT2));
    hud.textContent = ` · Sym #${point.index} (I: ${point.x.toFixed(2)}, Q: ${point.y.toFixed(2)}, EVM: ${evm.toFixed(1)} dB)`;
  }

  function render() {
    const snapshot = getSignalSnapshot({ stageIndex });
    const { stage } = snapshot;
    const activePreset = ANOMALY_PRESETS.find((item) => item.id === preset);
    points =
      activePreset && stageIndex > 0
        ? generateConstellationPoints(stage.id, {
            seed: snapshot.state.seed,
            count: snapshot.state.pointCount,
            scatter: Math.min(0.75, stage.scatter * activePreset.scatterScale),
            rotation: Math.max(
              -Math.PI,
              Math.min(Math.PI, stage.rotation + activePreset.rotationDelta),
            ),
          })
        : snapshot.points;

    root.dataset.stage = root.dataset.activeStage = stage.id;
    const position = formatStagePosition(stageIndex);
    previous.disabled = stageIndex === 0;
    next.disabled = stageIndex === SIGNAL_STAGES.length - 1;
    scrubber.value = String(stageIndex);
    scrubber.setAttribute('aria-valuetext', position);
    presetButtons.forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.tracePreset === preset)),
    );

    rows.forEach((row, idx) => {
      const active = idx === stageIndex;
      row.classList.toggle('trace-inspector__stage-row--active', active);
      if (active) row.setAttribute('aria-current', 'step');
      else row.removeAttribute('aria-current');
      row.querySelector('.trace-inspector__stage-state')!.textContent = active
        ? 'Active stage'
        : `Stage ${idx + 1}`;
      nodes[idx]!.classList.toggle('trace-inspector__path-node--active', active);
    });
    setText('[data-trace-position]', position);
    setText('[data-trace-status]', `${position}. ${stage.output}.`);
    const readout = query('[data-trace-readout]');
    if (readout.dataset.stage !== stage.id) {
      const template = query<HTMLTemplateElement>(`[data-trace-readout-template="${stage.id}"]`);
      readout.replaceChildren(template.content.cloneNode(true));
      readout.dataset.stage = stage.id;
    }
    setText(
      'svg desc',
      `Active stage: ${stage.label}. ${stage.summary} The constellation uses fixed illustrative values and is not hardware-measured.`,
    );
    setText(
      '.trace-inspector__plot-caption',
      `FIXED ILLUSTRATIVE QPSK VIEW / ${stage.label.toUpperCase()}`,
    );
    points.forEach((point, idx) => {
      const { x, y } = projectConstellationPoint(point, 220);
      circles[idx]!.style.transform = `translate(${x}px, ${y}px)`;
    });
    inspect();
  }

  function moveToStage(index: number, announce = true) {
    stageIndex = clampStageIndex(index);
    render();
    syncFindingUrl({ stage: String(stageIndex), preset });
    announcement.textContent = announce
      ? `${formatStagePosition(stageIndex)}. ${SIGNAL_STAGES[stageIndex]!.output}.`
      : '';
  }

  previous.addEventListener('click', () => moveToStage(stageIndex - 1), options);
  next.addEventListener('click', () => moveToStage(stageIndex + 1), options);
  reset.addEventListener(
    'click',
    () => {
      preset = 'default';
      hovered = pinned = null;
      moveToStage(0);
      announcement.textContent = 'Reset to Stage 1 of 4 · Source.';
    },
    options,
  );
  scrubber.addEventListener('input', () => moveToStage(Number(scrubber.value), false), options);
  presetButtons.forEach((button) =>
    button.addEventListener(
      'click',
      () => {
        const id = ANOMALY_PRESETS.find((item) => item.id === button.dataset.tracePreset)?.id;
        if (!id) return;
        preset = preset === id ? 'default' : id;
        const jump = stageIndex === 0 && preset !== 'default';
        if (jump) moveToStage(1);
        else {
          render();
          syncFindingUrl({ stage: String(stageIndex), preset });
        }
      },
      options,
    ),
  );
  rows.forEach((row, index) => row.addEventListener('click', () => moveToStage(index), options));

  function togglePin() {
    if (hovered === null) return;
    pinned = pinned === hovered ? null : hovered;
    inspect();
  }
  plot.addEventListener(
    'pointermove',
    (event) => {
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
      let closest: number | null = null;
      let distance = 40 / (Math.hypot(ctm.a, ctm.b) || 1);
      points.forEach((point) => {
        const projected = projectConstellationPoint(point, 220);
        const dist = Math.hypot(projected.x - (x - 250), projected.y - (y - 132));
        if (dist <= distance) {
          distance = dist;
          closest = point.index;
        }
      });
      if (hovered !== closest) {
        hovered = closest;
        inspect();
      }
    },
    options,
  );
  plot.addEventListener(
    'pointerleave',
    () => {
      hovered = null;
      inspect();
    },
    options,
  );
  plot.addEventListener('click', togglePin, options);
  root.addEventListener(
    'keydown',
    (event) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        moveToStage(stageIndex + (event.key === 'ArrowLeft' ? -1 : 1));
      } else if (event.key === 'Enter') togglePin();
    },
    options,
  );

  render();
  if (selectedStage !== null || selectedPreset !== null) {
    announcement.textContent = `${formatStagePosition(stageIndex)}. ${SIGNAL_STAGES[stageIndex]!.output}.`;
  }
  root.dataset.hydrated = 'true';
  query('.trace-inspector__controls').setAttribute('aria-busy', 'false');
  query('.trace-inspector__loading').hidden = true;
  scrubber.disabled = reset.disabled = false;
  presetButtons.forEach((button) => {
    button.disabled = false;
  });
  return () => events.abort();
}
