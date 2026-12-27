import {
  isMotionReduced,
  registerRouteLifecycle,
  toggleMotionPreference,
} from './motion-lifecycle';
import { copyEmailAddress } from './site-actions';

interface Packet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
}

const GRID = 16;
const DOT = 3;
const SPEED = 220;
const GLOW_R = 80;
const BASE_PACKET_COUNT = 14;
const MAX_PACKET_COUNT = 32;

function spawnPacket(width: number, height: number, isBurst = false): Packet {
  const horizontal = Math.random() < 0.72;
  const cols = Math.max(1, Math.floor(width / GRID));
  const rows = Math.max(1, Math.floor(height / GRID));
  const dir = Math.random() < 0.5 ? 1 : -1;
  const color = isBurst
    ? Math.random() < 0.5
      ? '#dfff68'
      : '#75d6d2'
    : Math.random() < 0.65
      ? '#75d6d2'
      : '#dfff68';

  if (horizontal) {
    const row = Math.floor(Math.random() * rows) * GRID + GRID * 0.5;
    return {
      x: dir > 0 ? -72 : width + 72,
      y: row,
      vx: dir * SPEED * (isBurst ? 1.25 : 0.85 + Math.random() * 0.4),
      vy: 0,
      color,
    };
  }
  const col = Math.floor(Math.random() * cols) * GRID + GRID * 0.5;
  return {
    x: col,
    y: dir > 0 ? -72 : height + 72,
    vx: 0,
    vy: dir * SPEED * (isBurst ? 1.25 : 0.85 + Math.random() * 0.4),
    color,
  };
}

registerRouteLifecycle((signal) => {
  const footer = document.querySelector<HTMLElement>('.closing-instrument');
  if (!footer) return;

  const motionBtn = footer.querySelector<HTMLButtonElement>('[data-motion-toggle]');
  const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const syncMotionButton = () => {
    if (!motionBtn) return;
    const reduced = isMotionReduced();
    motionBtn.setAttribute('aria-pressed', reduced ? 'true' : 'false');
    motionBtn.dataset.reduced = reduced ? 'true' : 'false';
  };

  motionBtn?.addEventListener(
    'click',
    () => {
      toggleMotionPreference();
      syncMotionButton();
    },
    { signal },
  );
  osReduced.addEventListener('change', syncMotionButton, { signal });
  window.addEventListener('motion:change', syncMotionButton, { signal });
  syncMotionButton();
  if (motionBtn) motionBtn.hidden = false;

  const copyBtn = footer.querySelector<HTMLButtonElement>('[data-copy-email]');
  const copyStatus = footer.querySelector<HTMLElement>('.copy-status');
  let copyTimer = 0;

  copyBtn?.addEventListener(
    'click',
    async () => {
      const email = copyBtn.dataset.copyEmail ?? '';
      const result = await copyEmailAddress(email);
      window.clearTimeout(copyTimer);

      if (result === 'copied') {
        copyBtn.dataset.copyState = 'copied';
        if (copyStatus) copyStatus.textContent = 'Email copied.';
        copyTimer = window.setTimeout(() => {
          copyBtn.dataset.copyState = 'idle';
        }, 2200);
      } else {
        copyBtn.dataset.copyState = 'error';
        if (copyStatus) {
          copyStatus.textContent = 'Select the email address or use the mail link.';
        }
        copyTimer = window.setTimeout(() => {
          copyBtn.dataset.copyState = 'idle';
        }, 3200);
      }
    },
    { signal },
  );

  if (copyBtn) copyBtn.hidden = false;

  const returnTop = footer.querySelector<HTMLAnchorElement>('[data-return-top]');
  const scrollToTop = (instant: boolean) => {
    window.scrollTo({
      top: 0,
      behavior: instant || isMotionReduced() ? 'instant' : 'smooth',
    });
    document.getElementById('main-content')?.focus({ preventScroll: true });
  };
  returnTop?.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      scrollToTop(event.detail === 0);
    },
    { signal },
  );
  returnTop?.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      scrollToTop(true);
    },
    { signal },
  );

  const clockEl = footer.querySelector<HTMLTimeElement>('[data-ist-clock]');
  let clockTimer = 0;
  const fullFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const shortFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const tickClock = () => {
    window.clearTimeout(clockTimer);
    if (!clockEl || signal.aborted || document.hidden) return;
    const now = new Date();
    const reduced = isMotionReduced();
    clockEl.textContent = reduced
      ? `${shortFormatter.format(now)} IST`
      : `${fullFormatter.format(now)} IST`;
    clockEl.setAttribute('datetime', now.toISOString());
    const period = reduced ? 60_000 : 1000;
    const delay = period - (Date.now() % period) + 15;
    clockTimer = window.setTimeout(tickClock, delay);
  };

  document.addEventListener('visibilitychange', tickClock, { signal });
  window.addEventListener('motion:change', tickClock, { signal });
  tickClock();

  const canvas = footer.querySelector<HTMLCanvasElement>('[data-signal-canvas]');
  const ctx = canvas?.getContext('2d');
  let rafId = 0;
  let inView = false;
  let lastTime = 0;
  let width = 0;
  let height = 0;
  let pointerX = -999;
  let pointerY = -999;
  const packets: Packet[] = [];

  const resizeCanvas = () => {
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (packets.length === 0) {
      for (let i = 0; i < BASE_PACKET_COUNT; i += 1) {
        packets.push(spawnPacket(width, height));
      }
    }
  };

  const drawFrame = (dt: number, animate: boolean) => {
    if (!ctx || width <= 0 || height <= 0) return;
    ctx.clearRect(0, 0, width, height);

    const glowSq = GLOW_R * GLOW_R;
    for (let y = GRID * 0.5; y < height; y += GRID) {
      for (let x = GRID * 0.5; x < width; x += GRID) {
        const dx = x - pointerX;
        const dy = y - pointerY;
        const distSq = dx * dx + dy * dy;
        if (animate && distSq < glowSq) {
          const t = 1 - Math.sqrt(distSq) / GLOW_R;
          ctx.fillStyle = `rgba(255, 133, 103, ${(0.22 + t * t * 0.78).toFixed(3)})`;
        } else {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        }
        ctx.fillRect(x - DOT * 0.5, y - DOT * 0.5, DOT, DOT);
      }
    }

    if (!animate) {
      for (let i = 0; i < 6; i += 1) {
        const py = Math.floor(((i + 1) * height) / 7 / GRID) * GRID + GRID * 0.5;
        const px = ((i * 193 + 64) % Math.max(80, width - 80)) + 40;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(117, 214, 210, 0.55)' : 'rgba(223, 255, 104, 0.55)';
        ctx.fillRect(px - 28, py - 1, 28, 2);
      }
      return;
    }

    for (let i = packets.length - 1; i >= 0; i -= 1) {
      const p = packets[i]!;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const out = p.x < -90 || p.x > width + 90 || p.y < -90 || p.y > height + 90;
      if (out) {
        if (packets.length > BASE_PACKET_COUNT) {
          packets.splice(i, 1);
        } else {
          packets[i] = spawnPacket(width, height);
        }
        continue;
      }

      const tailLen = 72;
      const steps = 6;
      const dirX = p.vx === 0 ? 0 : Math.sign(p.vx);
      const dirY = p.vy === 0 ? 0 : Math.sign(p.vy);
      for (let s = 0; s < steps; s += 1) {
        const frac = 1 - s / steps;
        const alpha = frac * frac * 0.85;
        const segX = p.x - dirX * (s * (tailLen / steps));
        const segY = p.y - dirY * (s * (tailLen / steps));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(segX - 1.5, segY - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
  };

  const loop = (now: number) => {
    if (!inView || document.hidden || isMotionReduced() || signal.aborted) {
      rafId = 0;
      return;
    }
    const dt = lastTime ? Math.min(0.05, (now - lastTime) * 0.001) : 0.016;
    lastTime = now;
    drawFrame(dt, true);
    rafId = window.requestAnimationFrame(loop);
  };

  const syncCanvas = () => {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
    lastTime = 0;
    if (!canvas || !ctx) return;
    if (isMotionReduced()) {
      drawFrame(0, false);
      return;
    }
    if (inView && !document.hidden) {
      rafId = window.requestAnimationFrame(loop);
    } else {
      drawFrame(0, false);
    }
  };

  let io: IntersectionObserver | null = null;
  let ro: ResizeObserver | null = null;
  if (canvas && ctx) {
    resizeCanvas();
    io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? false;
        syncCanvas();
      },
      { threshold: 0 },
    );
    io.observe(footer);

    ro = new ResizeObserver(() => {
      resizeCanvas();
      syncCanvas();
    });
    ro.observe(footer);

    footer.addEventListener(
      'pointermove',
      (e) => {
        const rect = canvas.getBoundingClientRect();
        pointerX = e.clientX - rect.left;
        pointerY = e.clientY - rect.top;
      },
      { passive: true, signal },
    );
    footer.addEventListener(
      'pointerleave',
      () => {
        pointerX = -999;
        pointerY = -999;
      },
      { signal },
    );
    window.addEventListener(
      'signal:pulse',
      (event) => {
        if (isMotionReduced()) return;
        const count = (event as CustomEvent<{ count?: number }>).detail?.count ?? 6;
        for (let i = 0; i < count && packets.length < MAX_PACKET_COUNT; i += 1) {
          packets.push(spawnPacket(width, height, true));
        }
      },
      { signal },
    );
    document.addEventListener('visibilitychange', syncCanvas, { signal });
    window.addEventListener('motion:change', syncCanvas, { signal });
    osReduced.addEventListener('change', syncCanvas, { signal });
  }

  return () => {
    window.clearTimeout(copyTimer);
    window.clearTimeout(clockTimer);
    window.cancelAnimationFrame(rafId);
    io?.disconnect();
    ro?.disconnect();
  };
});
