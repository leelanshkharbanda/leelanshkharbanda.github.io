import { registerRouteLifecycle } from './motion-lifecycle';

import { cloneDiagram } from './clone-diagram';

export function initDiagramInspector() {
  registerRouteLifecycle((signal) => {
    const dialog = document.querySelector<HTMLDialogElement>('#diagram-inspector');
    const canvas = document.querySelector<HTMLElement>('[data-diagram-inspector-canvas]');
    const title = document.querySelector<HTMLElement>('#diagram-inspector-title');
    const caption = document.querySelector<HTMLElement>('#diagram-inspector-caption');
    const closeButton = document.querySelector<HTMLButtonElement>('[data-diagram-inspector-close]');
    const zoomOut = document.querySelector<HTMLButtonElement>('[data-diagram-zoom-out]');
    const zoomIn = document.querySelector<HTMLButtonElement>('[data-diagram-zoom-in]');
    const fitButton = document.querySelector<HTMLButtonElement>('[data-diagram-fit]');
    const zoomOutput = document.querySelector<HTMLOutputElement>('[data-diagram-zoom-output]');

    if (
      !dialog ||
      !canvas ||
      !title ||
      !caption ||
      !closeButton ||
      !zoomOut ||
      !zoomIn ||
      !fitButton ||
      !zoomOutput
    ) {
      return;
    }

    const minZoom = 0.1;
    const maxZoom = 2.5;
    const zoomStep = 0.25;
    let activeSvg: SVGSVGElement | null = null;
    let baseWidth = 960;
    let baseHeight = 430;
    let zoom = 1;
    let trigger: HTMLButtonElement | null = null;
    let previousOverflow = '';

    const updateZoom = (nextZoom: number, center = true) => {
      zoom = Math.min(maxZoom, Math.max(minZoom, nextZoom));
      if (activeSvg) activeSvg.style.width = `${baseWidth * zoom}px`;
      zoomOutput.value = `${Math.round(zoom * 100)}%`;
      zoomOutput.textContent = `${Math.round(zoom * 100)}%`;
      zoomOut.disabled = zoom <= minZoom;
      zoomIn.disabled = zoom >= maxZoom;
      if (center) {
        window.requestAnimationFrame(() => {
          canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
          canvas.scrollTop = (canvas.scrollHeight - canvas.clientHeight) / 2;
        });
      }
    };

    const fitToViewport = () => {
      const styles = window.getComputedStyle(canvas);
      const availableWidth =
        canvas.clientWidth -
        Number.parseFloat(styles.paddingLeft) -
        Number.parseFloat(styles.paddingRight);
      const availableHeight =
        canvas.clientHeight -
        Number.parseFloat(styles.paddingTop) -
        Number.parseFloat(styles.paddingBottom);
      updateZoom(Math.min(availableWidth / baseWidth, availableHeight / baseHeight), false);
    };

    const openInspector = (button: HTMLButtonElement) => {
      const figure = button.closest<HTMLElement>('.project-visual__root');
      const source = figure?.querySelector<SVGSVGElement>('svg');
      if (!figure || !source || dialog.open) return;
      const clone = cloneDiagram(source, 'inspector');
      if (!clone) return;
      const preview = clone.querySelector('[data-layout="preview"]');
      if (preview) {
        preview.remove();
        clone.querySelector<SVGElement>('[data-inspect-art]')?.style.removeProperty('display');
        if (source.dataset.inspectViewbox) {
          clone.setAttribute('viewBox', source.dataset.inspectViewbox);
          clone.setAttribute('height', String(clone.viewBox.baseVal.height));
        }
        clone.querySelector<SVGElement>('[data-layout="full"]')?.style.removeProperty('display');
        if (figure.dataset.originalAlt)
          clone.setAttribute('aria-label', figure.dataset.originalAlt);
        if (figure.dataset.originalDescription) {
          const desc = document.createElementNS('http://www.w3.org/2000/svg', 'desc');
          desc.id = `${figure.id}-description-inspector`;
          desc.textContent = figure.dataset.originalDescription;
          clone.prepend(desc);
          clone.setAttribute('aria-describedby', desc.id);
        }
      }
      clone.classList.add('diagram-inspector__svg');

      activeSvg = clone;
      baseWidth = clone.viewBox.baseVal.width || 960;
      baseHeight = clone.viewBox.baseVal.height || 430;
      title.textContent = figure.dataset.projectTitle?.trim() || 'Diagram';
      const credit = figure.dataset.projectCredit?.trim();
      const diagramCaption =
        figure.dataset.originalCaption ??
        figure.querySelector('.project-visual__caption-text')?.textContent?.trim();
      caption.textContent = [credit, diagramCaption].filter(Boolean).join(' · ');
      trigger = button;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      canvas.replaceChildren(clone);
      updateZoom(1, false);
      dialog.showModal();
      canvas.scrollLeft = 0;
      canvas.scrollTop = 0;
    };

    const closeInspector = () => dialog.close();

    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-diagram-inspect]')) {
      button.hidden = false;
      button.addEventListener('click', () => openInspector(button), { signal });
    }

    closeButton.addEventListener('click', closeInspector, { signal });
    zoomOut.addEventListener('click', () => updateZoom(zoom - zoomStep), { signal });
    zoomIn.addEventListener('click', () => updateZoom(zoom + zoomStep), { signal });
    fitButton.addEventListener('click', fitToViewport, { signal });
    canvas.addEventListener(
      'keydown',
      (event) => {
        const horizontal = event.key === 'ArrowLeft' ? -80 : event.key === 'ArrowRight' ? 80 : 0;
        const vertical = event.key === 'ArrowUp' ? -80 : event.key === 'ArrowDown' ? 80 : 0;
        if (!horizontal && !vertical) return;
        canvas.scrollBy({ left: horizontal, top: vertical });
        event.preventDefault();
      },
      { signal },
    );

    dialog.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Tab') return;
        const focusable = [closeButton, zoomOut, zoomIn, fitButton, canvas, caption].filter(
          (element) => !element.hasAttribute('disabled') && element.getClientRects().length > 0,
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          last.focus();
          event.preventDefault();
        } else if (!event.shiftKey && document.activeElement === last) {
          first.focus();
          event.preventDefault();
        }
      },
      { signal },
    );

    dialog.addEventListener(
      'close',
      () => {
        canvas.replaceChildren();
        activeSvg = null;
        document.body.style.overflow = previousOverflow;
        trigger?.focus({ preventScroll: true });
        trigger = null;
      },
      { signal },
    );

    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  });
}
