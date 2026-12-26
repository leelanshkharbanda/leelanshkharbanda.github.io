import { useEffect, useRef, useState } from 'react';
import { readFindingParameter, syncFindingUrl, type FindingValue } from '../../lib/finding-url';
import {
  FIXTURE_NOTICE,
  SIMULATION_LABEL,
  SIGNAL_STAGES,
  clampStageIndex,
  formatSignalMetric,
  formatStagePosition,
  generateConstellationPoints,
  getSignalSnapshot,
  projectConstellationPoint,
  resetSignalState,
} from '../../lib/signal-model';

export interface TraceInspectorProps {
  id?: string;
}

type AnomalyPresetId = FindingValue<'preset'>;

const ANOMALY_PRESETS: readonly {
  id: AnomalyPresetId;
  label: string;
  scatterScale: number;
  rotationDelta: number;
}[] = [
  { id: 'awgn', label: 'Clean AWGN', scatterScale: 0.45, rotationDelta: 0 },
  { id: 'isi', label: 'Multipath ISI', scatterScale: 1.35, rotationDelta: -0.15 },
  { id: 'cfo', label: 'CFO Drift', scatterScale: 0.75, rotationDelta: 0.58 },
];

const CHRONOS_SOURCE_URL = 'https://github.com/leelanshkharbanda/Chronos-DSP';

export default function TraceInspector({ id = 'chronos-trace-inspector' }: TraceInspectorProps) {
  const [stageIndex, setStageIndex] = useState(resetSignalState().stageIndex);
  const [preset, setPreset] = useState<AnomalyPresetId>('default');
  const [isHydrated, setIsHydrated] = useState(false);
  const [announcement, setAnnouncement] = useState('Initial illustrative source stage.');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const snapshot = getSignalSnapshot({ stageIndex });
  const { stage } = snapshot;
  const activePreset = ANOMALY_PRESETS.find((item) => item.id === preset);
  const points =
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

  const safeId =
    id
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'chronos-trace-inspector';
  const headingId = `trace-inspector-${safeId}-heading`;
  const titleId = `trace-inspector-${safeId}-svg-title`;
  const descriptionId = `trace-inspector-${safeId}-svg-description`;
  const scrollDescriptionId = `trace-inspector-${safeId}-scroll-description`;
  const markerId = `trace-inspector-${safeId}-arrow`;
  const panelId = `trace-inspector-${safeId}-panel`;
  const activeHeadingId = `trace-inspector-${safeId}-active-heading`;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const selectedStage = readFindingParameter(params, 'stage');
    const selectedPreset = readFindingParameter(params, 'preset');
    const restoredPreset = selectedPreset ?? 'default';
    const restoredStage = selectedStage === null ? 0 : Number(selectedStage);
    const initialStage = restoredPreset !== 'default' && restoredStage === 0 ? 1 : restoredStage;
    setStageIndex(initialStage);
    setPreset(restoredPreset);
    if (selectedStage !== null || selectedPreset !== null) {
      setAnnouncement(
        `${formatStagePosition(initialStage)}. ${SIGNAL_STAGES[initialStage]!.output}.`,
      );
    }
    setIsHydrated(true);
  }, []);

  function syncStageUrl(nextIndex: number, nextPreset: AnomalyPresetId) {
    syncFindingUrl({ stage: String(nextIndex), preset: nextPreset });
  }

  function moveToStage(nextIndex: number, announce = true, nextPreset = preset) {
    const boundedIndex = clampStageIndex(nextIndex);
    const nextStage = SIGNAL_STAGES[boundedIndex]!;
    setStageIndex(boundedIndex);
    syncStageUrl(boundedIndex, nextPreset);
    setAnnouncement(announce ? `${formatStagePosition(boundedIndex)}. ${nextStage.output}.` : '');
  }

  function resetTrace() {
    const defaults = resetSignalState();
    setStageIndex(defaults.stageIndex);
    setPreset('default');
    setPinnedIdx(null);
    setHoveredIdx(null);
    syncStageUrl(defaults.stageIndex, 'default');
    setAnnouncement('Reset to Stage 1 of 4 · Source.');
  }

  const inspectedIdx = hoveredIdx ?? pinnedIdx;
  const inspectedPoint =
    inspectedIdx !== null ? (points.find((pt) => pt.index === inspectedIdx) ?? null) : null;
  const inspectedProjected = inspectedPoint ? projectConstellationPoint(inspectedPoint, 220) : null;
  const inspectedEvm = inspectedPoint
    ? (() => {
        const err = Math.hypot(
          inspectedPoint.x - inspectedPoint.idealX,
          inspectedPoint.y - inspectedPoint.idealY,
        );
        const ref = Math.SQRT2;
        return 20 * Math.log10(Math.max(0.001, err / ref));
      })()
    : null;

  function handlePlotPointerMove(event: React.PointerEvent<SVGGElement>) {
    const svg = svgRef.current;
    if (!svg || !isHydrated) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
    const plotX = local.x - 250;
    const plotY = local.y - 132;
    const scale = Math.hypot(ctm.a, ctm.b) || 1;
    const snapRadius = 40 / scale;

    let closestIdx: number | null = null;
    let closestDist = snapRadius;
    for (const point of points) {
      const proj = projectConstellationPoint(point, 220);
      const dist = Math.hypot(proj.x - plotX, proj.y - plotY);
      if (dist <= closestDist) {
        closestDist = dist;
        closestIdx = point.index;
      }
    }
    setHoveredIdx(closestIdx);
  }

  return (
    <section
      className="trace-inspector__root"
      id={`trace-inspector-${safeId}`}
      aria-labelledby={headingId}
      data-stage={stage.id}
      data-active-stage={stage.id}
      data-hydrated={isHydrated ? 'true' : 'false'}
      onKeyDown={(event) => {
        if (!isHydrated) return;
        if (event.target instanceof HTMLInputElement) return;
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          moveToStage(stageIndex - 1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          moveToStage(stageIndex + 1);
        } else if (event.key === 'Enter' && hoveredIdx !== null) {
          setPinnedIdx((prev) => (prev === hoveredIdx ? null : hoveredIdx));
        }
      }}
    >
      <header className="trace-inspector__header">
        <div>
          <p className="trace-inspector__eyebrow">Chronos-DSP</p>
          <h2 className="trace-inspector__heading" id={headingId}>
            Signal stages
          </h2>
          <p className="trace-inspector__introduction">{FIXTURE_NOTICE}</p>
        </div>
        <p className="trace-inspector__evidence-label">{SIMULATION_LABEL}</p>
      </header>

      <div
        className="trace-inspector__controls"
        role="group"
        aria-label="Signal sketch controls"
        aria-busy={!isHydrated}
      >
        <button
          className="trace-inspector__button"
          type="button"
          disabled={!isHydrated || stageIndex === 0}
          onClick={() => moveToStage(stageIndex - 1)}
          aria-controls={panelId}
        >
          Previous
        </button>
        <button
          className="trace-inspector__button"
          type="button"
          disabled={!isHydrated || stageIndex === SIGNAL_STAGES.length - 1}
          onClick={() => moveToStage(stageIndex + 1)}
          aria-controls={panelId}
        >
          Next
        </button>
        <button
          className="trace-inspector__button trace-inspector__button--reset"
          type="button"
          disabled={!isHydrated}
          onClick={resetTrace}
          aria-controls={panelId}
        >
          Reset
        </button>
        <label className="trace-inspector__scrubber">
          <span className="trace-inspector__scrubber-heading">
            <span>Signal stage</span>
            <span aria-hidden="true">{formatStagePosition(stageIndex)}</span>
          </span>
          <input
            data-trace-scrubber
            type="range"
            min={0}
            max={SIGNAL_STAGES.length - 1}
            step={1}
            value={stageIndex}
            disabled={!isHydrated}
            aria-valuetext={formatStagePosition(stageIndex)}
            aria-controls={panelId}
            onChange={(event) => moveToStage(Number(event.currentTarget.value), false)}
          />
        </label>
        <div className="trace-inspector__presets" role="group" aria-label="Channel anomaly presets">
          {ANOMALY_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="trace-inspector__preset-btn"
              aria-pressed={preset === item.id}
              disabled={!isHydrated}
              onClick={() => {
                const nextPreset = preset === item.id ? 'default' : item.id;
                setPreset(nextPreset);
                if (stageIndex === 0 && nextPreset !== 'default') moveToStage(1, true, nextPreset);
                else syncStageUrl(stageIndex, nextPreset);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {!isHydrated && (
        <p className="trace-inspector__loading">
          Showing the first stage statically until controls load.
        </p>
      )}

      <ol className="trace-inspector__stages" aria-label="Signal path stages">
        {SIGNAL_STAGES.map((row) => {
          const isActive = row.id === stage.id;
          return (
            <li
              className={`trace-inspector__stage-row${isActive ? ' trace-inspector__stage-row--active' : ''}`}
              key={row.id}
              aria-current={isActive ? 'step' : undefined}
              data-stage={row.id}
              onClick={() => isHydrated && moveToStage(row.index)}
            >
              <span className="trace-inspector__stage-datum" aria-hidden="true">
                {row.datum}
              </span>
              <div className="trace-inspector__stage-copy">
                <h3 className="trace-inspector__stage-label">{row.label}</h3>
                <p className="trace-inspector__stage-summary">{row.summary}</p>
              </div>
              <span className="trace-inspector__stage-state">
                {isActive ? 'Active stage' : `Stage ${row.index + 1}`}
              </span>
            </li>
          );
        })}
      </ol>

      <p className="trace-inspector__status">
        {formatStagePosition(stageIndex)}. {stage.output}.
        {inspectedPoint && inspectedEvm !== null && (
          <span className="trace-inspector__hud">
            {' '}
            · Sym #{inspectedPoint.index} (I: {inspectedPoint.x.toFixed(2)}, Q:{' '}
            {inspectedPoint.y.toFixed(2)}, EVM: {inspectedEvm.toFixed(1)} dB)
          </span>
        )}
      </p>
      <p
        className="sr-only"
        data-trace-announcement
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </p>

      <div className="trace-inspector__panel" id={panelId}>
        <div className="trace-inspector__readout">
          <p className="trace-inspector__readout-position">{formatStagePosition(stageIndex)}</p>
          <h3 className="trace-inspector__readout-heading" id={activeHeadingId}>
            {stage.label} <span className="trace-inspector__readout-datum">{stage.datum}</span>
          </h3>
          <p className="trace-inspector__readout-detail">{stage.detail}</p>
          <p className="trace-inspector__readout-change">
            <strong>What changes:</strong> {stage.change}
          </p>
          <p className="trace-inspector__readout-output">
            <strong>Output:</strong> {stage.output}
          </p>

          <dl className="trace-inspector__metrics">
            {stage.metrics.map((metric) => (
              <div className="trace-inspector__metric" key={metric.label}>
                <dt className="trace-inspector__metric-label">{metric.label}</dt>
                <dd className="trace-inspector__metric-value">
                  {formatSignalMetric(metric)}
                  {metric.unit ? (
                    <span className="trace-inspector__metric-unit"> {metric.unit}</span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>

          <p className="trace-inspector__source-note">
            Code:{' '}
            <a className="trace-inspector__source-link" href={CHRONOS_SOURCE_URL}>
              Chronos-DSP on GitHub
            </a>
            .
          </p>
        </div>

        <figure
          className="trace-inspector__figure"
          data-visual-scroll
          tabIndex={0}
          aria-label="Interactive signal path and constellation"
          aria-describedby={scrollDescriptionId}
        >
          <span className="sr-only" id={scrollDescriptionId}>
            If the sketch is wider than its frame, use Left and Right Arrow keys or scroll
            horizontally.
          </span>
          <svg
            ref={svgRef}
            className="trace-inspector__svg"
            viewBox="0 0 720 390"
            width="720"
            height="390"
            role="img"
            aria-labelledby={`${titleId} ${descriptionId}`}
            focusable="false"
            preserveAspectRatio="xMidYMid meet"
          >
            <title id={titleId}>Illustrative signal path and QPSK constellation</title>
            <desc id={descriptionId}>
              Active stage: {stage.label}. {stage.summary} The constellation uses fixed illustrative
              values and is not hardware-measured.
            </desc>
            <defs>
              <marker
                id={markerId}
                className="trace-inspector__arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path className="trace-inspector__arrow-path" d="M 0 0 L 10 5 L 0 10 z" />
              </marker>
            </defs>

            <g className="trace-inspector__path" aria-hidden="true">
              {SIGNAL_STAGES.map((row) => {
                const x = 52 + row.index * 166;
                const isActive = row.id === stage.id;
                return (
                  <g
                    className={`trace-inspector__path-node${isActive ? ' trace-inspector__path-node--active' : ''}`}
                    data-stage={row.id}
                    key={row.id}
                  >
                    <rect
                      className="trace-inspector__path-box"
                      x={x}
                      y="34"
                      width="132"
                      height="62"
                      rx="2"
                    />
                    <text className="trace-inspector__path-datum" x={x + 12} y="55">
                      {row.datum}
                    </text>
                    <text className="trace-inspector__path-label" x={x + 12} y="80">
                      {row.label}
                    </text>
                  </g>
                );
              })}
              <path
                className="trace-inspector__path-link"
                d="M 184 65 L 216 65"
                marker-end={`url(#${markerId})`}
              />
              <path
                className="trace-inspector__path-link"
                d="M 350 65 L 382 65"
                marker-end={`url(#${markerId})`}
              />
              <path
                className="trace-inspector__path-link"
                d="M 516 65 L 548 65"
                marker-end={`url(#${markerId})`}
              />
            </g>

            <g
              className="trace-inspector__constellation"
              transform="translate(250 132)"
              aria-hidden="true"
              onPointerMove={handlePlotPointerMove}
              onPointerLeave={() => setHoveredIdx(null)}
              onClick={() => {
                if (hoveredIdx !== null) {
                  setPinnedIdx((prev) => (prev === hoveredIdx ? null : hoveredIdx));
                }
              }}
            >
              <rect
                className="trace-inspector__plot-frame"
                x="0"
                y="0"
                width="220"
                height="220"
                rx="2"
              />
              <path className="trace-inspector__axis" d="M 110 12 L 110 208 M 12 110 L 208 110" />
              <text className="trace-inspector__plot-label" x="208" y="102" text-anchor="end">
                I
              </text>
              <text className="trace-inspector__plot-label" x="118" y="20">
                Q
              </text>
              {inspectedProjected && (
                <g className="trace-inspector__crosshair">
                  <line x1={inspectedProjected.x} y1="12" x2={inspectedProjected.x} y2="208" />
                  <line x1="12" y1={inspectedProjected.y} x2="208" y2={inspectedProjected.y} />
                  <circle cx={inspectedProjected.x} cy={inspectedProjected.y} r="7" />
                </g>
              )}
              {points.map((point) => {
                const projected = projectConstellationPoint(point, 220);
                const isSelected = point.index === inspectedIdx;
                return (
                  <circle
                    className={`trace-inspector__point${isSelected ? ' trace-inspector__point--selected' : ''}`}
                    cx={0}
                    cy={0}
                    r={isSelected ? '5' : '3.5'}
                    style={{ transform: `translate(${projected.x}px, ${projected.y}px)` }}
                    key={point.index}
                  />
                );
              })}
            </g>
            <text className="trace-inspector__plot-caption" x="360" y="378" text-anchor="middle">
              FIXED ILLUSTRATIVE QPSK VIEW / {stage.label.toUpperCase()}
            </text>
          </svg>
          <figcaption className="trace-inspector__figure-caption">
            <span>Active stage, numbers, and constellation update together.</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
