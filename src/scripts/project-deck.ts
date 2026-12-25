import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

registerRouteLifecycle((signal) => {
  const deck = document.querySelector<HTMLElement>('[data-project-deck]');
  if (!deck) return;

  const frame = deck.querySelector<HTMLElement>('[data-deck-frame]');
  const sheets = [...deck.querySelectorAll<HTMLElement>('[data-deck-sheet]')];
  const btn = deck.querySelector<HTMLButtonElement>('[data-deck-btn]');
  const readout = deck.querySelector<HTMLElement>('[data-deck-count]');
  const status = deck.querySelector<HTMLElement>('[data-deck-status]');
  if (!frame || sheets.length < 2 || !btn) return;

  // Sheets in DOM order from top (0 = Hardware & systems) to back (2 = Earlier work).
  let order = sheets.map((_, i) => i);
  let shuffling = false;
  let timerId = 0;

  const applyPositions = () => {
    const total = order.length;
    order.forEach((sheetIdx, depth) => {
      const sheet = sheets[sheetIdx]!;
      sheet.dataset.depth = String(depth);
      sheet.style.zIndex = String(total - depth);
    });
    const topIdx = order[0]!;
    const topSheet = sheets[topIdx]!;
    const displayNum = String(topIdx + 1).padStart(2, '0');
    const totalNum = String(total).padStart(2, '0');
    if (readout) readout.textContent = `${displayNum}/${totalNum}`;
    const label = topSheet.dataset.sheetTitle ?? `Sheet ${displayNum}`;
    if (status) status.textContent = `Showing ${label} (${topIdx + 1} of ${total}).`;
  };

  const shuffle = () => {
    if (shuffling) return;
    const topIdx = order[0]!;
    const topSheet = sheets[topIdx]!;

    if (isMotionReduced()) {
      order = [...order.slice(1), topIdx];
      applyPositions();
      return;
    }

    shuffling = true;
    topSheet.classList.add('is-peeling');
    topSheet.style.zIndex = String(order.length + 2);

    timerId = window.setTimeout(() => {
      order = [...order.slice(1), topIdx];
      topSheet.classList.remove('is-peeling');
      applyPositions();
      const newTop = sheets[order[0]!]!;
      newTop.classList.add('is-settling');
      timerId = window.setTimeout(() => {
        newTop.classList.remove('is-settling');
        shuffling = false;
      }, 240);
    }, 230);
  };

  // Progressive enhancement: only reveal active shuffle button once JS runs.
  btn.hidden = false;
  deck.classList.add('is-ready');
  btn.addEventListener('click', shuffle, { signal });
  frame.addEventListener('click', shuffle, { signal });

  deck.addEventListener(
    'pointermove',
    (event) => {
      if (isMotionReduced()) return;
      const r = deck.getBoundingClientRect();
      const nx = (event.clientX - r.left) / r.width - 0.5;
      const ny = (event.clientY - r.top) / r.height - 0.5;
      deck.style.setProperty('--deck-rx', `${(-ny * 6.5).toFixed(2)}deg`);
      deck.style.setProperty('--deck-ry', `${(nx * 8.5).toFixed(2)}deg`);
    },
    { passive: true, signal },
  );

  deck.addEventListener(
    'pointerleave',
    () => {
      deck.style.setProperty('--deck-rx', '0deg');
      deck.style.setProperty('--deck-ry', '0deg');
    },
    { signal },
  );

  applyPositions();

  return () => {
    window.clearTimeout(timerId);
    deck.classList.remove('is-ready');
    for (const s of sheets) s.classList.remove('is-peeling', 'is-settling');
  };
});
