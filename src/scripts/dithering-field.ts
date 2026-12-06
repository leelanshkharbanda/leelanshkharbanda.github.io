import { isMotionReduced, syncMotionAttributes } from './motion-lifecycle';

const FRAME_BUDGET_MS = 1000 / 30;
const FLOW_SIZE = 128;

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
  vec4 prev = texture(uPrevFlow, vUv);
  vec2 vel = (prev.rg - 0.5) * 2.0 * uDissipation;
  float energy = prev.b * uDissipation;

  vec2 diff = vUv - uPointer;
  diff.x *= uAspect;
  float stamp = smoothstep(uFalloff, 0.0, length(diff));
  float speed = clamp(length(uVelocity), 0.0, 1.0);

  vel = clamp(vel + uVelocity * stamp * 0.65, -1.0, 1.0);
  energy = clamp(energy + stamp * (0.28 + speed * 0.72), 0.0, 1.0);

  if (length(vel) < 0.012) vel = vec2(0.0);
  if (energy < 0.008) energy = 0.0;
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

void main() {
  float pitch = max(1.0, round(uCellSize * uDpr));
  ivec2 cell = ivec2(floor(gl_FragCoord.xy / pitch));
  vec2 cellUv = (vec2(cell) + 0.5) * pitch / uResolution;

  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = vec2((cellUv.x - 0.5) * aspect, cellUv.y - 0.5);

  vec3 flowSample = texture(uFlow, cellUv).rgb;
  vec2 flowVel = (flowSample.rg - 0.5) * 2.0;
  float wake = flowSample.b;

  vec2 q = p - flowVel * 0.055;
  float scrollPhase = uScroll * 1.15;
  vec2 s1 = vec2(-0.52 * aspect * 0.6,  0.24);
  vec2 s2 = vec2( 0.48 * aspect * 0.6, -0.20);

  float wave1 = cos(length(q - s1) * 26.0 - uTime * 0.85 + scrollPhase);
  float wave2 = cos(length(q - s2) * 22.0 + uTime * 0.70 - scrollPhase * 0.6 + 1.1);
  float carrier = cos((q.x * 11.0 + q.y * 8.0) - uTime * 0.35);
  float field = smoothstep(0.15, 0.98, abs((wave1 + wave2) * 0.5) * 0.78 + carrier * 0.22);

  float edgeX = smoothstep(0.28, 0.82, abs(cellUv.x - 0.5) * 2.0);
  float edgeY = smoothstep(0.30, 0.90, abs(cellUv.y - 0.5) * 2.0);
  float marginWeight = mix(0.08, 1.0, max(edgeX * 0.92, edgeY * 0.6));
  float textSafe = smoothstep(0.10, 0.42, abs(cellUv.x - 0.28) * 1.35 + abs(cellUv.y - 0.48) * 0.45);
  marginWeight *= mix(0.22, 1.0, textSafe);

  float density = clamp(field * 0.125 * marginWeight + wake * (0.06 + field * 0.085), 0.0, 0.22);
  bool isDot = density > bayerThreshold(cell);
  float tealSignal = clamp(wake * 1.15 + smoothstep(0.78, 1.0, field) * 0.35, 0.0, 1.0);
  bool isTeal = isDot && (tealSignal > bayerThreshold(cell + ivec2(3, 5)));

  vec3 color = uPaper;
  if (isDot) {
    color = isTeal ? mix(uPaper, uTeal, 0.72) : mix(uPaper, uInk, 0.48);
  }
  fragColor = vec4(color, 1.0);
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
  let inView = true;
  let gridW = 1;
  let gridH = 1;
  let imgData: ImageData | null = null;
  let ptrX = -10;
  let ptrY = -10;
  let tgtX = -10;
  let tgtY = -10;

  const canAnimate = () =>
    finePointer.matches && !isMotionReduced() && !isSaveDataActive() && !document.hidden && inView;

  const resize = () => {
    const cellSize = window.innerWidth < 640 ? 7 : 6;
    gridW = Math.max(1, Math.min(260, Math.ceil(window.innerWidth / cellSize)));
    gridH = Math.max(1, Math.min(180, Math.ceil(window.innerHeight / cellSize)));
    canvas.width = gridW;
    canvas.height = gridH;
    if (ctx) imgData = ctx.createImageData(gridW, gridH);
    canvas.dataset.ready = 'true';
  };

  const renderFrame = (timeSec: number, updateFlow: boolean) => {
    if (!ctx || !imgData) return;
    if (updateFlow) {
      ptrX += (tgtX - ptrX) * 0.1;
      ptrY += (tgtY - ptrY) * 0.1;
    }
    const data = imgData.data;
    const scrollPhase = window.scrollY * 0.0012;
    const aspect = gridW / Math.max(1, gridH);
    for (let y = 0; y < gridH; y += 1) {
      const uy = y / gridH;
      for (let x = 0; x < gridW; x += 1) {
        const ux = x / gridW;
        const px = (ux - 0.5) * aspect;
        const py = uy - 0.5;
        const d1 = Math.hypot(px + 0.31 * aspect, py - 0.24);
        const d2 = Math.hypot(px - 0.29 * aspect, py + 0.2);
        const w1 = Math.cos(d1 * 26 - timeSec * 0.85 + scrollPhase);
        const w2 = Math.cos(d2 * 22 + timeSec * 0.7 - scrollPhase * 0.6 + 1.1);
        const field = Math.min(1, Math.max(0, (Math.abs((w1 + w2) * 0.5) - 0.15) / 0.83));
        const edgeX = Math.min(1, Math.max(0, (Math.abs(ux - 0.5) * 2 - 0.3) / 0.55));
        const edgeY = Math.min(1, Math.max(0, (Math.abs(uy - 0.5) * 2 - 0.32) / 0.62));
        const safeDist = Math.abs(ux - 0.28) * 1.35 + Math.abs(uy - 0.48) * 0.45;
        const textSafe = Math.min(1, Math.max(0, (safeDist - 0.1) / 0.32));
        const margin =
          (0.08 + 0.92 * Math.max(edgeX * 0.92, edgeY * 0.6)) * (0.22 + 0.78 * textSafe);
        const wake = Math.max(0, 1 - Math.hypot((ux - ptrX) * aspect, uy - ptrY) / 0.16);
        const density = Math.min(0.22, field * 0.125 * margin + wake * 0.06);
        const threshold = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const isDot = density > threshold;
        const idx = (y * gridW + x) * 4;
        if (!isDot) {
          data[idx] = 246;
          data[idx + 1] = 242;
          data[idx + 2] = 231;
          data[idx + 3] = 255;
        } else if (wake > 0.35 || field > 0.84) {
          data[idx] = 63;
          data[idx + 1] = 132;
          data[idx + 2] = 121;
          data[idx + 3] = 255;
        } else {
          data[idx] = 123;
          data[idx + 1] = 122;
          data[idx + 2] = 113;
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
    if (now - lastDraw >= FRAME_BUDGET_MS) {
      lastDraw = now;
      renderFrame(now * 0.001, true);
    }
    rafId = window.requestAnimationFrame(loop);
  };

  const sync = () => {
    const allowed = finePointer.matches && !isMotionReduced() && !isSaveDataActive();
    canvas.dataset.motion = allowed ? 'animated' : 'static';
    document.documentElement.classList.toggle('has-dither-motion', allowed);
    window.cancelAnimationFrame(rafId);
    rafId = 0;
    if (allowed && !document.hidden && inView) {
      lastDraw = 0;
      rafId = window.requestAnimationFrame(loop);
    } else {
      renderFrame(0, false);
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
  let inView = true;
  let dpr = 1;
  let ptrX = -10;
  let ptrY = -10;
  let velX = 0;
  let velY = 0;
  let scrollNorm = 0;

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
    };
    return true;
  };

  if (!initResources()) {
    return mountCanvas2DFallback(canvas);
  }

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(window.innerWidth * dpr));
    const height = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    canvas.dataset.ready = 'true';
  };

  const canAnimate = () =>
    finePointer.matches && !isMotionReduced() && !isSaveDataActive() && !document.hidden && inView;

  const renderFrame = (timeSec: number, updateFlow: boolean) => {
    const readTarget = targets[ping];
    const writeTarget = targets[1 - ping];
    if (!vao || !flowProgram || !mainProgram || !readTarget || !writeTarget) return;

    gl.bindVertexArray(vao);

    if (updateFlow) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, writeTarget.fbo);
      gl.viewport(0, 0, FLOW_SIZE, FLOW_SIZE);
      gl.useProgram(flowProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, readTarget.texture);
      gl.uniform1i(flowLocs.uPrevFlow, 0);
      gl.uniform2f(flowLocs.uPointer, ptrX, ptrY);
      gl.uniform2f(flowLocs.uVelocity, velX, velY);
      gl.uniform1f(flowLocs.uAspect, canvas.width / Math.max(1, canvas.height));
      gl.uniform1f(flowLocs.uFalloff, 0.14);
      gl.uniform1f(flowLocs.uDissipation, 0.93);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ping = 1 - ping;
      velX *= 0.6;
      velY *= 0.6;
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
    gl.uniform1f(mainLocs.uScroll, scrollNorm);
    gl.uniform1f(mainLocs.uCellSize, window.innerWidth < 640 ? 3.5 : 3.0);
    gl.uniform3f(mainLocs.uPaper, 0.9647, 0.949, 0.9059);
    gl.uniform3f(mainLocs.uInk, 0.1137, 0.1176, 0.098);
    gl.uniform3f(mainLocs.uTeal, 0.0667, 0.4196, 0.3765);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const loop = (now: number) => {
    if (!canAnimate()) {
      sync();
      return;
    }
    if (now - lastDraw >= FRAME_BUDGET_MS) {
      lastDraw = now;
      renderFrame(now * 0.001, true);
    }
    rafId = window.requestAnimationFrame(loop);
  };

  const sync = () => {
    const allowed = finePointer.matches && !isMotionReduced() && !isSaveDataActive();
    canvas.dataset.motion = allowed ? 'animated' : 'static';
    document.documentElement.classList.toggle('has-dither-motion', allowed);
    window.cancelAnimationFrame(rafId);
    rafId = 0;

    if (allowed && !document.hidden && inView) {
      lastDraw = 0;
      rafId = window.requestAnimationFrame(loop);
    } else {
      renderFrame(0.0, false);
    }
  };

  let prevPtrX = -10;
  let prevPtrY = -10;
  let hasMoved = false;
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!canAnimate()) return;
      const nx = e.clientX / Math.max(1, window.innerWidth);
      const ny = 1.0 - e.clientY / Math.max(1, window.innerHeight);
      if (!hasMoved) {
        hasMoved = true;
        prevPtrX = nx;
        prevPtrY = ny;
      }
      velX = Math.max(-1, Math.min(1, (nx - prevPtrX) * 14));
      velY = Math.max(-1, Math.min(1, (ny - prevPtrY) * 14));
      prevPtrX = nx;
      prevPtrY = ny;
      ptrX = nx;
      ptrY = ny;
    },
    { passive: true, signal: ac.signal },
  );

  window.addEventListener(
    'scroll',
    () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollNorm = window.scrollY / maxScroll;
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

  window.addEventListener('pagehide', destroy, { signal: ac.signal });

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
  window.__ditherFieldController = mountWebGL2Dither(canvas);
}

if (typeof window !== 'undefined') {
  document.addEventListener('astro:page-load', bootDitherField);
  if (document.readyState !== 'loading') {
    bootDitherField();
  }
}
