const finePointer = window.matchMedia('(pointer: fine)');

const initDiagramHud = () => {
  const figures = [...document.querySelectorAll<HTMLElement>('[data-diagram-hud]')];

  for (const figure of figures) {
    const hud = figure.querySelector<HTMLElement>('[data-hud-layer]');
    const readout = figure.querySelector<HTMLElement>('[data-hud-readout]');
    const svg = figure.querySelector<SVGSVGElement>('svg');
    if (!hud || !readout || !svg) continue;

    const nodes = [...figure.querySelectorAll<SVGGraphicsElement>('[data-node]')];
    const connectors = [...figure.querySelectorAll<SVGGraphicsElement>('[data-connector]')];
    const count = figure.parentElement?.querySelector<HTMLElement>('[data-visual-count]');
    const summary = `${nodes.length}n · ${connectors.length}e`;
    if (count) count.textContent = summary;
    readout.textContent = summary;
    let frame = 0;
    let point: { x: number; y: number } | null = null;

    const paint = () => {
      frame = 0;
      if (!point) return;
      const bounds = svg.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) return;

      const localX = Math.max(0, Math.min(bounds.width, point.x - bounds.left));
      const localY = Math.max(0, Math.min(bounds.height, point.y - bounds.top));
      hud.style.setProperty('--hud-x', `${localX.toFixed(1)}px`);
      hud.style.setProperty('--hud-y', `${localY.toFixed(1)}px`);
      hud.style.setProperty('--hud-height', `${bounds.height.toFixed(1)}px`);

      let nearestName = '';
      let nearestDistance = Number.POSITIVE_INFINITY;
      for (const node of nodes) {
        const box = node.getBoundingClientRect();
        const distance = Math.hypot(
          box.left + box.width / 2 - point.x,
          box.top + box.height / 2 - point.y,
        );
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestName = node.getAttribute('data-node') ?? '';
        }
      }

      const snapped = nearestDistance < 40;
      figure.classList.toggle('is-hud-near', snapped);
      readout.textContent = snapped
        ? `node ${nearestName.toUpperCase()}`
        : `${Math.round((localX / bounds.width) * 100)} · ${Math.round((localY / bounds.height) * 100)}`;
    };

    figure.addEventListener('pointerenter', (event) => {
      if (!finePointer.matches) return;
      point = { x: event.clientX, y: event.clientY };
      figure.classList.add('is-hud-active');
      if (!frame) frame = requestAnimationFrame(paint);
    });

    figure.addEventListener('pointermove', (event) => {
      if (!finePointer.matches) return;
      point = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    });

    figure.addEventListener('pointerleave', () => {
      point = null;
      figure.classList.remove('is-hud-active', 'is-hud-near');
      readout.textContent = summary;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    });
  }
};

initDiagramHud();

export {};
