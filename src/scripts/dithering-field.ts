import { isMotionReduced, syncMotionAttributes } from './motion-lifecycle';

const FLOW_SIZE = 128;
const BASE_FRAME_BUDGET_MS = 1000 / 60;

const VERTEX_SRC = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  float x = float((gl_VertexID & 1) << 2) - 1.0;
  float y = float((gl_VertexID & 2) << 1) - 1.0;
  vUv = vec2(x, y) * 0.5 + 0.5;
  gl_Position = vec4(x, y, 0.0, 1.0);
}`;

const FLOW_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPrevFlow;
uniform vec2 uPointer;
uniform vec2 uVelocity;
uniform float uAspect;
uniform float uFalloff;
uniform float uDissipation;

void main() {
  vec2 texel = vec2(1.0 / 128.0);
  vec4 center = texture(uPrevFlow, vUv);
  vec2 prevVel = (center.rg - 0.5) * 2.0;

  // Semi-Lagrangian back-trace advection + soft 4-tap diffusion for liquid wakes
  vec2 advectUv = clamp(
    vUv - prevVel * vec2(0.0044 / max(uAspect, 0.5), 0.0044),
    texel,
    1.0 - texel
  );
  vec4 advected = texture(uPrevFlow, advectUv);
  vec4 diffused = (
    advected * 4.0 +
    texture(uPrevFlow, advectUv + vec2(texel.x, 0.0)) +
    texture(uPrevFlow, advectUv - vec2(texel.x, 0.0)) +
    texture(uPrevFlow, advectUv + vec2(0.0, texel.y)) +
    texture(uPrevFlow, advectUv - vec2(0.0, texel.y))
  ) / 8.0;

  vec2 vel = (diffused.rg - 0.5) * 2.0 * uDissipation;
  float energy = diffused.b * uDissipation;

  vec2 diff = vUv - uPointer;
  diff.x *= uAspect;
  float distSq = dot(diff, diff);
  float sigmaSq = max(uFalloff * uFalloff, 0.0001);
  float stamp = exp(-distSq / sigmaSq);
  float speed = clamp(length(uVelocity), 0.0, 1.0);

  vel = clamp(vel + uVelocity * stamp * 0.52, -1.0, 1.0);
  energy = clamp(energy + stamp * (0.14 + speed * 0.62), 0.0, 1.0);

  if (length(vel) < 0.005) vel = vec2(0.0);
  if (energy < 0.004) energy = 0.0;
  fragColor = vec4(vel * 0.5 + 0.5, energy, 1.0);
}`;

const MAIN_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uFlow;
uniform vec2 uResolution;
uniform float uDpr;
uniform float uTime;
uniform float uScroll;
uniform float uCellSize;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec3 uTeal;
uniform vec3 uSignal;
uniform vec4 uPulses[3];
uniform float uPulseTone[3];

const int BAYER8[64] = int[64](
   0, 32,  8, 40,  2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44,  4, 36, 14, 46,  6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
   3, 35, 11, 43,  1, 33,  9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47,  7, 39, 13, 45,  5, 37,
  63, 31, 55, 23, 61, 29, 53, 21
);

float bayerThreshold(ivec2 cell) {
  return (float(BAYER8[(cell.y & 7) * 8 + (cell.x & 7)]) + 0.5) / 64.0;
}

vec2 fluidWarp(vec2 p, float t) {
  float a = sin(p.x * 2.6 + t * 0.44) * cos(p.y * 2.2 - t * 0.34);
  float b = cos(p.x * 2.0 - p.y * 2.8 + t * 0.30);
  float c = sin(p.x * 4.4 + p.y * 3.6 - t * 0.50) * 0.42;
  return vec2(a + c, b - c * 0.78);
}

void main() {
  float pitch = max(4.0, round(uCellSize * uDpr));
  ivec2 cell = ivec2(floor(gl_FragCoord.xy / pitch));
  vec2 cellLocal = fract(gl_FragCoord.xy / pitch) - 0.5;
  vec2 cellUv = (vec2(cell) + 0.5) * pitch / uResolution;

  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec3 flowSample = texture(uFlow, cellUv).rgb;
  vec2 flowVel = (flowSample.rg - 0.5) * 2.0;
  float wake = flowSample.b;

  // Fluidly warped concentric sonar rings fused with gentle dual-source interference
  vec2 p = vec2((cellUv.x - 0.52) * aspect, cellUv.y - 0.50) - flowVel * 0.11;
  vec2 warpedP = p + fluidWarp(p, uTime) * 0.068;
  float r = length(warpedP);

  float scrollPhase = uScroll * 2.4;
  float sonarRings = 0.5 + 0.5 * cos(r * 16.5 - uTime * 0.85 + scrollPhase);
  float sonarSwell = 0.5 + 0.5 * cos(r * 7.8 - uTime * 0.42 + scrollPhase * 0.5 + 1.0);
  float carrier = 0.5 + 0.5 * cos((warpedP.x * 10.0 + warpedP.y * 7.5) - uTime * 0.28);

  float wave = smoothstep(0.16, 0.96, sonarRings * 0.64 + sonarSwell * 0.24 + carrier * 0.12);
  float coreAperture = smoothstep(0.032, 0.11, r);
  float outerEnvelope = 1.0 - smoothstep(0.58, 1.40, r) * 0.26;
  float ripple = wake * (0.55 + 0.28 * sin(wake * 11.0 - uTime * 3.0));
  float sonarField = clamp(wave * coreAperture * outerEnvelope + ripple, 0.0, 1.0);

  // Traveling RF wavefronts emitted from the Channel Sketchpad artifact
  float pulseWave = 0.0;
  float pulseSignal = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 pl = uPulses[i];
    if (pl.w > 0.005) {
      vec2 dp = vec2((cellUv.x - pl.x) * aspect, cellUv.y - pl.y);
      float dist = length(dp);
      float band = dist - pl.z;
      float env = exp(-(band * band) / 0.0075);
      float ring = 0.58 + 0.42 * cos(band * 44.0);
      float contrib = env * ring * pl.w;
      pulseWave = max(pulseWave, contrib);
      pulseSignal = max(pulseSignal, contrib * uPulseTone[i]);
    }
  }

  // Editorial framing: generous margins + quiet zone behind left hero typography
  float edgeX = smoothstep(0.22, 0.80, abs(cellUv.x - 0.5) * 2.0);
  float edgeY = smoothstep(0.26, 0.88, abs(cellUv.y - 0.5) * 2.0);
  float marginWeight = mix(0.16, 1.0, max(edgeX * 0.92, edgeY * 0.62));
  float copyDist = length(vec2((cellUv.x - 0.22) * 1.25, (cellUv.y - 0.46) * 1.15));
  float heroQuiet = mix(0.18, 1.0, smoothstep(0.15, 0.36, copyDist));

  // Hybrid Bayer ordered dithering + circular halftone sonar dots
  float energy = clamp(
    sonarField * mix(0.24, 0.88, marginWeight) * heroQuiet +
      (wake * 0.40 + pulseWave * 0.72) * mix(0.45, 1.0, heroQuiet),
    0.0,
    0.96
  );
  float threshold = bayerThreshold(cell);
  float ditherDensity = clamp(energy * 0.72, 0.0, 0.96);
  bool ditherHit = ditherDensity > threshold;

  // Wave crests and active RF pulses stay cohesive circular halftone dots; tails dissolve into 8x8 Bayer stipple
  float crest = max(smoothstep(0.46, 0.92, energy), smoothstep(0.22, 0.78, pulseWave));
  float dotPresence = max(ditherHit ? 1.0 : 0.0, crest);
  if (dotPresence < 0.05) {
    fragColor = vec4(uPaper, 1.0);
    return;
  }

  float radius = mix(0.27, 0.45, sqrt(energy));
  float aa = 1.15 / pitch;
  float dotMask = smoothstep(radius + aa, radius - aa, length(cellLocal)) * dotPresence;

  // Portfolio-native palette: archival ink -> trace teal on crests/direct -> terracotta signal on ripples/echo
  float tealMix = clamp(smoothstep(0.32, 0.84, sonarField) + wake * 0.45 + pulseWave * 0.85, 0.0, 1.0);
  bool isTealCell = tealMix > bayerThreshold(cell + ivec2(3, 5));
  vec3 baseColor = isTealCell ? mix(uInk, uTeal, 0.86) : mix(uInk, uTeal, 0.28);
  float signalBlend = max(smoothstep(0.26, 0.80, wake) * 0.62, smoothstep(0.12, 0.72, pulseSignal) * 0.82);
  vec3 dotColor = mix(baseColor, uSignal, signalBlend);

  float inkAlpha = mix(0.28, 0.62, max(energy, pulseWave * 0.85));
  fragColor = vec4(mix(uPaper, dotColor, dotMask * inkAlpha), 1.0);
}`;

interface DitherFieldController {
  canvas: HTMLCanvasElement;
  sync: () => void;
  destroy: () => void;
}

declare global {
  interface Window {
    __ditherFieldController?: DitherFieldController;
  }
}

const visibleOnRoute = () => document.body.hasAttribute('data-dither-visible');

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function isSaveDataActive(): boolean {
  if (!('connection' in navigator)) return false;
  const conn = navigator.connection;
  return typeof conn === 'object' && conn !== null && 'saveData' in conn && conn.saveData === true;
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vsSource: string,
  fsSource: string,
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function createFlowTarget(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (!texture || !fbo) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    FLOW_SIZE,
    FLOW_SIZE,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.clearColor(0.5, 0.5, 0.0, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { texture, fbo };
}

function mountCanvas2DFallback(canvas: HTMLCanvasElement): DitherFieldController {
  const ctx = canvas.getContext('2d', { alpha: false });
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let rafId = 0;
  let lastDraw = 0;
  let lastNow = 0;
  let elapsedSec = 0;
  let inView = true;
  let gridW = 1;
  let gridH = 1;
  let imgData: ImageData | null = null;
  let ptrX = -10;
  let ptrY = -10;
  let tgtX = -10;
  let tgtY = -10;

  const canAnimate = () =>
    visibleOnRoute() &&
    finePointer.matches &&
    !isMotionReduced() &&
    !isSaveDataActive() &&
    !document.hidden &&
    inView;

  const resize = () => {
    const cellSize = window.innerWidth < 640 ? 7 : 6;
    gridW = Math.max(1, Math.min(260, Math.ceil(window.innerWidth / cellSize)));
    gridH = Math.max(1, Math.min(180, Math.ceil(window.innerHeight / cellSize)));
    canvas.width = gridW;
    canvas.height = gridH;
    if (ctx) imgData = ctx.createImageData(gridW, gridH);
    canvas.dataset.ready = 'true';
  };

  const renderFrame = (timeSec: number, dt: number, updateFlow: boolean) => {
    if (!ctx || !imgData) return;
    if (updateFlow && dt > 0) {
      const ease = 1 - Math.exp(-dt * 12);
      ptrX += (tgtX - ptrX) * ease;
      ptrY += (tgtY - ptrY) * ease;
    }
    const data = imgData.data;
    const scrollPhase = window.scrollY * 0.0018;
    const aspect = gridW / Math.max(1, gridH);
    for (let y = 0; y < gridH; y += 1) {
      const uy = y / gridH;
      for (let x = 0; x < gridW; x += 1) {
        const ux = x / gridW;
        const sx = (ux - 0.52) * aspect;
        const sy = uy - 0.5;
        const warp =
          0.045 * Math.sin(sx * 2.6 + timeSec * 0.44) * Math.cos(sy * 2.2 - timeSec * 0.34);
        const r = Math.hypot(sx + warp, sy - warp * 0.8);
        const rings = 0.5 + 0.5 * Math.cos(r * 16.5 - timeSec * 0.85 + scrollPhase);
        const aperture = Math.min(1, Math.max(0, (r - 0.032) / 0.08));
        const wake = Math.max(0, 1 - Math.hypot((ux - ptrX) * aspect, uy - ptrY) / 0.18);
        const field = Math.min(1, Math.max(0, rings * aperture + wake * 0.5));

        const edgeX = Math.min(1, Math.max(0, (Math.abs(ux - 0.5) * 2 - 0.22) / 0.58));
        const edgeY = Math.min(1, Math.max(0, (Math.abs(uy - 0.5) * 2 - 0.26) / 0.62));
        const copyDist = Math.hypot((ux - 0.22) * 1.25, (uy - 0.46) * 1.15);
        const quiet = 0.18 + 0.82 * Math.min(1, Math.max(0, (copyDist - 0.15) / 0.21));
        const margin = (0.16 + 0.84 * Math.max(edgeX * 0.92, edgeY * 0.62)) * quiet;

        const density = Math.min(0.75, field * margin * 0.65 + wake * 0.32);
        const threshold = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const isDot = density > threshold;
        const idx = (y * gridW + x) * 4;
        if (!isDot) {
          data[idx] = 246;
          data[idx + 1] = 242;
          data[idx + 2] = 231;
          data[idx + 3] = 255;
        } else if (wake > 0.36) {
          data[idx] = 185;
          data[idx + 1] = 92;
          data[idx + 2] = 68;
          data[idx + 3] = 255;
        } else if (field > 0.58) {
          data[idx] = 63;
          data[idx + 1] = 132;
          data[idx + 2] = 121;
          data[idx + 3] = 255;
        } else {
          data[idx] = 115;
          data[idx + 1] = 114;
          data[idx + 2] = 105;
          data[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  };

  const loop = (now: number) => {
    if (!canAnimate()) {
      sync();
      return;
    }
    if (now - lastDraw >= 1000 / 30) {
      const dt = lastNow ? Math.min(0.05, (now - lastNow) * 0.001) : 1 / 30;
      lastDraw = now;
      lastNow = now;
      elapsedSec += dt;
      renderFrame(elapsedSec, dt, true);
    }
    rafId = window.requestAnimationFrame(loop);
  };

  const sync = () => {
    const visible = visibleOnRoute();
    const allowed = visible && finePointer.matches && !isMotionReduced() && !isSaveDataActive();
    canvas.dataset.motion = allowed ? 'animated' : 'static';
    document.documentElement.classList.toggle('has-dither-motion', allowed);
    window.cancelAnimationFrame(rafId);
    rafId = 0;
    lastDraw = 0;
    lastNow = 0;
    if (visible) renderFrame(elapsedSec, 0, false);
    if (allowed && !document.hidden && inView) {
      rafId = window.requestAnimationFrame(loop);
    }
  };

  const ac = new AbortController();
  const opts = { passive: true, signal: ac.signal };

  window.addEventListener(
    'pointermove',
    (e) => {
      if (!canAnimate()) return;
      tgtX = e.clientX / Math.max(1, window.innerWidth);
      tgtY = e.clientY / Math.max(1, window.innerHeight);
    },
    opts,
  );
  window.addEventListener(
    'resize',
    () => {
      resize();
      sync();
    },
    opts,
  );
  document.addEventListener('visibilitychange', sync, { signal: ac.signal });
  window.addEventListener('motion:change', sync, { signal: ac.signal });
  window.addEventListener('portfolio-motion-change', sync, { signal: ac.signal });
  window.addEventListener(
    'dither:wave',
    (e) => {
      if (!canAnimate()) return;
      const d = (e as CustomEvent<{ x?: number; y?: number }>).detail;
      if (d && typeof d.x === 'number' && typeof d.y === 'number') {
        tgtX = d.x;
        tgtY = d.y;
      }
    },
    { signal: ac.signal },
  );
  finePointer.addEventListener('change', sync, { signal: ac.signal });
  osReduced.addEventListener('change', sync, { signal: ac.signal });

  const io = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      sync();
    },
    { threshold: 0 },
  );
  io.observe(canvas);

  const mo = new MutationObserver(sync);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-motion-reduced'],
  });

  resize();
  sync();

  return {
    canvas,
    sync,
    destroy: () => {
      window.cancelAnimationFrame(rafId);
      ac.abort();
      io.disconnect();
      mo.disconnect();
    },
  };
}

function mountWebGL2Dither(canvas: HTMLCanvasElement): DitherFieldController {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    depth: false,
    stencil: false,
    antialias: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false,
  });
  if (!gl) return mountCanvas2DFallback(canvas);

  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ac = new AbortController();

  let vao: WebGLVertexArrayObject | null = null;
  let flowProgram: WebGLProgram | null = null;
  let mainProgram: WebGLProgram | null = null;
  let targets: [ReturnType<typeof createFlowTarget>, ReturnType<typeof createFlowTarget>] = [
    null,
    null,
  ];
  let ping = 0;

  let flowLocs: Record<string, WebGLUniformLocation | null> = {};
  let mainLocs: Record<string, WebGLUniformLocation | null> = {};

  let rafId = 0;
  let lastDraw = 0;
  let lastNow = 0;
  let frameBudgetMs = BASE_FRAME_BUDGET_MS;
  let elapsedSec = 0;
  let inView = true;
  let dpr = 1;

  // Smooth spring-damped pointer and scroll state for fluid motion
  let ptrX = -10;
  let ptrY = -10;
  let tgtPtrX = -10;
  let tgtPtrY = -10;
  let velX = 0;
  let velY = 0;
  let hasMoved = false;

  let scrollTarget = 0;
  let scrollSmooth = 0;

  // Up to 3 simultaneous traveling RF wavefronts triggered from the Channel Sketchpad
  const pulses = [
    { x: 0.5, y: 0.5, radius: 0, speed: 0.66, strength: 0, decay: 0.95, tone: 0 },
    { x: 0.5, y: 0.5, radius: 0, speed: 0.66, strength: 0, decay: 0.95, tone: 0 },
    { x: 0.5, y: 0.5, radius: 0, speed: 0.66, strength: 0, decay: 0.95, tone: 0 },
  ];
  let pulseCursor = 0;
  const pulseVecData = new Float32Array(12);
  const pulseToneData = new Float32Array(3);

  const spawnWavePulse = (x: number, y: number, tone: number, strength = 1.0, speed = 0.68) => {
    const slot = pulses[pulseCursor]!;
    pulseCursor = (pulseCursor + 1) % pulses.length;
    slot.x = x;
    slot.y = y;
    slot.radius = 0.02;
    slot.speed = speed;
    slot.strength = Math.max(0, Math.min(1.2, strength));
    slot.decay = 0.92;
    slot.tone = tone;
  };

  const initResources = (): boolean => {
    vao = gl.createVertexArray();
    flowProgram = createProgram(gl, VERTEX_SRC, FLOW_FRAG_SRC);
    mainProgram = createProgram(gl, VERTEX_SRC, MAIN_FRAG_SRC);
    targets = [createFlowTarget(gl), createFlowTarget(gl)];
    if (!vao || !flowProgram || !mainProgram || !targets[0] || !targets[1]) return false;

    flowLocs = {
      uPrevFlow: gl.getUniformLocation(flowProgram, 'uPrevFlow'),
      uPointer: gl.getUniformLocation(flowProgram, 'uPointer'),
      uVelocity: gl.getUniformLocation(flowProgram, 'uVelocity'),
      uAspect: gl.getUniformLocation(flowProgram, 'uAspect'),
      uFalloff: gl.getUniformLocation(flowProgram, 'uFalloff'),
      uDissipation: gl.getUniformLocation(flowProgram, 'uDissipation'),
    };

    mainLocs = {
      uFlow: gl.getUniformLocation(mainProgram, 'uFlow'),
      uResolution: gl.getUniformLocation(mainProgram, 'uResolution'),
      uDpr: gl.getUniformLocation(mainProgram, 'uDpr'),
      uTime: gl.getUniformLocation(mainProgram, 'uTime'),
      uScroll: gl.getUniformLocation(mainProgram, 'uScroll'),
      uCellSize: gl.getUniformLocation(mainProgram, 'uCellSize'),
      uPaper: gl.getUniformLocation(mainProgram, 'uPaper'),
      uInk: gl.getUniformLocation(mainProgram, 'uInk'),
      uTeal: gl.getUniformLocation(mainProgram, 'uTeal'),
      uSignal: gl.getUniformLocation(mainProgram, 'uSignal'),
      uPulses: gl.getUniformLocation(mainProgram, 'uPulses'),
      uPulseTone: gl.getUniformLocation(mainProgram, 'uPulseTone'),
    };
    return true;
  };

  if (!initResources()) {
    return mountCanvas2DFallback(canvas);
  }

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.max(1, Math.floor(window.innerWidth * dpr));
    const height = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    canvas.dataset.ready = 'true';
  };

  const canAnimate = () =>
    visibleOnRoute() &&
    finePointer.matches &&
    !isMotionReduced() &&
    !isSaveDataActive() &&
    !document.hidden &&
    inView;

  const renderFrame = (timeSec: number, dt: number, updateFlow: boolean) => {
    const readTarget = targets[ping];
    const writeTarget = targets[1 - ping];
    if (!vao || !flowProgram || !mainProgram || !readTarget || !writeTarget) return;

    if (updateFlow && dt > 0) {
      const ptrAlpha = 1 - Math.exp(-dt * 18);
      if (hasMoved) {
        const nextX = ptrX + (tgtPtrX - ptrX) * ptrAlpha;
        const nextY = ptrY + (tgtPtrY - ptrY) * ptrAlpha;
        velX = Math.max(-1, Math.min(1, ((nextX - ptrX) / Math.max(dt, 0.008)) * 0.24));
        velY = Math.max(-1, Math.min(1, ((nextY - ptrY) / Math.max(dt, 0.008)) * 0.24));
        ptrX = nextX;
        ptrY = nextY;
      }

      const scrollAlpha = 1 - Math.exp(-dt * 10);
      scrollSmooth += (scrollTarget - scrollSmooth) * scrollAlpha;

      for (const pl of pulses) {
        if (pl.strength > 0.004) {
          pl.radius += pl.speed * dt;
          pl.strength *= Math.exp(-pl.decay * dt);
          if (pl.strength < 0.005 || pl.radius > 2.4) {
            pl.strength = 0;
          }
        }
      }
    }

    gl.bindVertexArray(vao);

    if (updateFlow) {
      const dissipation = Math.pow(0.962, Math.max(0.5, dt * 60));
      gl.bindFramebuffer(gl.FRAMEBUFFER, writeTarget.fbo);
      gl.viewport(0, 0, FLOW_SIZE, FLOW_SIZE);
      gl.useProgram(flowProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, readTarget.texture);
      gl.uniform1i(flowLocs.uPrevFlow, 0);
      gl.uniform2f(flowLocs.uPointer, ptrX, ptrY);
      gl.uniform2f(flowLocs.uVelocity, velX, velY);
      gl.uniform1f(flowLocs.uAspect, canvas.width / Math.max(1, canvas.height));
      gl.uniform1f(flowLocs.uFalloff, 0.11);
      gl.uniform1f(flowLocs.uDissipation, dissipation);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ping = 1 - ping;
    }

    const activeFlow = targets[ping]!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(mainProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, activeFlow.texture);
    gl.uniform1i(mainLocs.uFlow, 0);
    gl.uniform2f(mainLocs.uResolution, canvas.width, canvas.height);
    gl.uniform1f(mainLocs.uDpr, dpr);
    gl.uniform1f(mainLocs.uTime, timeSec);
    gl.uniform1f(mainLocs.uScroll, scrollSmooth);
    gl.uniform1f(mainLocs.uCellSize, window.innerWidth < 640 ? 6.0 : 5.5);
    gl.uniform3f(mainLocs.uPaper, 0.9647, 0.949, 0.9059);
    gl.uniform3f(mainLocs.uInk, 0.1137, 0.1176, 0.098);
    gl.uniform3f(mainLocs.uTeal, 0.0667, 0.4196, 0.3765);
    gl.uniform3f(mainLocs.uSignal, 0.6627, 0.2039, 0.102);
    for (let i = 0; i < pulses.length; i += 1) {
      const pl = pulses[i]!;
      const off = i * 4;
      pulseVecData[off] = pl.x;
      pulseVecData[off + 1] = pl.y;
      pulseVecData[off + 2] = pl.radius;
      pulseVecData[off + 3] = pl.strength;
      pulseToneData[i] = pl.tone;
    }
    gl.uniform4fv(mainLocs.uPulses, pulseVecData);
    gl.uniform1fv(mainLocs.uPulseTone, pulseToneData);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const loop = (now: number) => {
    if (!canAnimate()) {
      sync();
      return;
    }
    if (now - lastDraw >= frameBudgetMs) {
      const dt = lastNow ? Math.min(0.05, (now - lastNow) * 0.001) : 1 / 60;
      lastDraw = now;
      lastNow = now;
      elapsedSec += dt;
      const t0 = performance.now();
      renderFrame(elapsedSec, dt, true);
      const drawMs = performance.now() - t0;
      frameBudgetMs =
        drawMs > 10
          ? Math.min(100, Math.max(BASE_FRAME_BUDGET_MS, drawMs * 2.5))
          : BASE_FRAME_BUDGET_MS;
    }
    rafId = window.requestAnimationFrame(loop);
  };

  const sync = () => {
    const visible = visibleOnRoute();
    const allowed = visible && finePointer.matches && !isMotionReduced() && !isSaveDataActive();
    canvas.dataset.motion = allowed ? 'animated' : 'static';
    document.documentElement.classList.toggle('has-dither-motion', allowed);
    window.cancelAnimationFrame(rafId);
    rafId = 0;
    lastDraw = 0;
    lastNow = 0;
    frameBudgetMs = BASE_FRAME_BUDGET_MS;

    if (visible) renderFrame(elapsedSec, 0, false);

    if (allowed && !document.hidden && inView) {
      rafId = window.requestAnimationFrame(loop);
    }
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      if (!canAnimate()) return;
      const nx = e.clientX / Math.max(1, window.innerWidth);
      const ny = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      if (!hasMoved) {
        hasMoved = true;
        ptrX = nx;
        ptrY = ny;
      }
      tgtPtrX = nx;
      tgtPtrY = ny;
    },
    { passive: true, signal: ac.signal },
  );

  window.addEventListener(
    'scroll',
    () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollTarget = window.scrollY / maxScroll;
    },
    { passive: true, signal: ac.signal },
  );

  window.addEventListener(
    'resize',
    () => {
      resize();
      sync();
    },
    { passive: true, signal: ac.signal },
  );

  document.addEventListener('visibilitychange', sync, { signal: ac.signal });
  window.addEventListener('motion:change', sync, { signal: ac.signal });
  window.addEventListener('portfolio-motion-change', sync, { signal: ac.signal });
  window.addEventListener(
    'dither:wave',
    (e) => {
      if (!canAnimate()) return;
      const d = (
        e as CustomEvent<{
          x?: number;
          y?: number;
          tone?: 'direct' | 'echo';
          strength?: number;
          speed?: number;
        }>
      ).detail;
      if (!d || typeof d.x !== 'number' || typeof d.y !== 'number') return;
      spawnWavePulse(
        d.x,
        1.0 - d.y,
        d.tone === 'echo' ? 1.0 : 0.0,
        d.strength ?? 1.0,
        d.speed ?? 0.68,
      );
    },
    { signal: ac.signal },
  );
  finePointer.addEventListener('change', sync, { signal: ac.signal });
  osReduced.addEventListener('change', sync, { signal: ac.signal });

  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    },
    { signal: ac.signal },
  );

  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      if (initResources()) {
        resize();
        sync();
      }
    },
    { signal: ac.signal },
  );

  const io = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      sync();
    },
    { threshold: 0 },
  );
  io.observe(canvas);

  const mo = new MutationObserver(sync);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion', 'data-motion-reduced'],
  });

  resize();
  sync();

  const destroy = () => {
    window.cancelAnimationFrame(rafId);
    ac.abort();
    io.disconnect();
    mo.disconnect();
    if (vao) gl.deleteVertexArray(vao);
    if (flowProgram) gl.deleteProgram(flowProgram);
    if (mainProgram) gl.deleteProgram(mainProgram);
    for (const t of targets) {
      if (t) {
        gl.deleteFramebuffer(t.fbo);
        gl.deleteTexture(t.texture);
      }
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };

  window.addEventListener(
    'pagehide',
    (event) => {
      if (event.persisted) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else destroy();
    },
    { signal: ac.signal },
  );

  return {
    canvas,
    sync,
    destroy,
  };
}

function bootDitherField(): void {
  syncMotionAttributes();
  const canvas = document.querySelector<HTMLCanvasElement>('canvas.dither-field');
  if (!canvas) return;
  const existing = window.__ditherFieldController;
  if (existing && existing.canvas === canvas) {
    existing.sync();
    return;
  }
  existing?.destroy();
  if (!visibleOnRoute()) {
    canvas.dataset.motion = 'static';
    window.__ditherFieldController = undefined;
    return;
  }
  window.__ditherFieldController = mountWebGL2Dither(canvas);
}

if (typeof window !== 'undefined') {
  document.addEventListener('astro:page-load', bootDitherField);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) bootDitherField();
  });
  if (document.readyState !== 'loading') {
    bootDitherField();
  }
}
