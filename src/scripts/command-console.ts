import { navigate } from 'astro:transitions/client';
import { isMotionReduced, toggleMotionPreference } from './motion-lifecycle';
import {
  copyEmailAddress,
  dispatchSignalPulse,
  dispatchWorkFilter,
  type WorkCategory,
} from './site-actions';
import { carryWorkStateToCase, workReturnTargets } from './work-return';
import { rankSearchEntries, type SearchKind } from '../lib/command-search';

declare global {
  interface Window {
    __cmdConsoleBound?: boolean;
  }
}

function initCommandConsole(): void {
  const dialog = document.querySelector<HTMLDialogElement>('#cmd-console');
  if (!dialog) return;

  const input = dialog.querySelector<HTMLInputElement>('[data-cmd-input]');
  const closeBtn = dialog.querySelector<HTMLButtonElement>('[data-cmd-close]');
  const status = dialog.querySelector<HTMLElement>('[data-cmd-status]');
  const announcement = dialog.querySelector<HTMLElement>('[data-cmd-announcement]');
  const list = dialog.querySelector<HTMLElement>('[data-cmd-list]');
  const empty = dialog.querySelector<HTMLElement>('[data-cmd-empty]');
  const allRows = [...dialog.querySelectorAll<HTMLElement>('[data-cmd-row]')];
  if (!input || !list || !empty || allRows.length === 0) return;

  const searchEntries = allRows.map((row) => ({
    row,
    kind: (row.dataset.cmdKind ?? 'action') as SearchKind,
    primary: row.dataset.cmdPrimary ?? '',
    keywords: row.dataset.cmdKeywords ?? '',
  }));
  let activeIdx = 0;
  let matches = [...allRows];

  const visibleRows = () => matches;

  const announce = (message: string) => {
    if (announcement) announcement.textContent = message;
  };

  const rowTitle = (row: HTMLElement | undefined) =>
    row?.querySelector<HTMLElement>('.cmd-console__title')?.textContent?.trim() ?? '';

  const syncMotionHint = () => {
    const motionRow = allRows.find((row) => row.dataset.cmdId === 'toggle-motion');
    const hint = motionRow?.querySelector<HTMLElement>('.cmd-console__hint');
    if (hint) {
      hint.textContent = isMotionReduced() ? 'CURRENT: REDUCED' : 'CURRENT: FULL';
    }
  };

  const setActive = (nextIdx: number, reportSelection = false) => {
    const visible = visibleRows();
    if (visible.length === 0) {
      activeIdx = -1;
      for (const row of allRows) {
        row.classList.remove('is-active');
        row.removeAttribute('aria-current');
      }
      return;
    }
    activeIdx = ((nextIdx % visible.length) + visible.length) % visible.length;
    for (const row of allRows) {
      row.classList.remove('is-active');
      row.removeAttribute('aria-current');
    }
    const target = visible[activeIdx]!;
    target.classList.add('is-active');
    target.setAttribute('aria-current', 'true');
    target.scrollIntoView({ block: 'nearest' });
    if (reportSelection) announce(`${rowTitle(target)}, ${activeIdx + 1} of ${visible.length}`);
  };

  const filterRows = () => {
    matches = rankSearchEntries(input.value, searchEntries).map(({ row }) => row);
    const shown = new Set(matches);
    for (const row of allRows) {
      if (row.parentElement) row.parentElement.hidden = !shown.has(row);
    }

    // Keep DOM and keyboard order identical, restoring the original order when cleared.
    for (const row of matches) {
      if (row.parentElement) list.insertBefore(row.parentElement, empty);
    }
    empty.hidden = matches.length !== 0;
    list.scrollTop = 0;
    setActive(0);
    if (matches.length === 0) announce('No matching projects or commands.');
    else announce(`${matches.length} results. First: ${rowTitle(matches[0])}.`);
  };

  const openConsole = () => {
    if (dialog.open) return;
    input.value = '';
    if (status) status.textContent = '';
    syncMotionHint();
    filterRows();
    dialog.showModal();
    input.focus();
  };

  const closeConsole = () => {
    if (dialog.open) dialog.close();
  };

  const executeRow = async (row: HTMLElement | undefined) => {
    if (!row) return;
    const action = row.dataset.cmdAction;
    const target = row.dataset.cmdTarget ?? '';

    if (action === 'navigate' && target) {
      const grid = document.querySelector('[data-work-grid]');
      const item = [...(grid?.querySelectorAll<HTMLElement>('[data-work-item]') ?? [])].find(
        (candidate) => target === `/work/${candidate.dataset.flipId}/`,
      );
      // A search result may live outside the currently visible category. Return
      // to the search control without putting the visitor's search terms in a URL.
      const returnTarget = item?.classList.contains('is-hidden')
        ? workReturnTargets.search
        : undefined;
      const destination = grid
        ? carryWorkStateToCase(target, new URLSearchParams(window.location.search), returnTarget)
        : target;
      closeConsole();
      void navigate(destination);
      return;
    }

    if (action === 'filter') {
      const category = (target || 'all') as WorkCategory;
      closeConsole();
      if (
        window.location.pathname.startsWith('/work') &&
        document.querySelector('[data-work-grid]')
      ) {
        dispatchWorkFilter(category);
      } else {
        const nextUrl =
          category === 'all' ? '/work/' : `/work/?category=${encodeURIComponent(category)}`;
        void navigate(nextUrl);
      }
      return;
    }

    if (action === 'copy-email') {
      const result = await copyEmailAddress(target);
      if (status) {
        status.textContent = result === 'copied' ? 'COPIED TO CLIPBOARD' : 'COPY FAILED';
      }
      window.setTimeout(closeConsole, 550);
      return;
    }

    if (action === 'toggle-motion') {
      const reduced = toggleMotionPreference();
      syncMotionHint();
      if (status) {
        status.textContent = reduced ? 'MOTION: REDUCED' : 'MOTION: FULL';
      }
      return;
    }

    if (action === 'send-pulse') {
      dispatchSignalPulse(8);
      if (status) status.textContent = 'SIGNAL PULSE SENT';
      window.setTimeout(closeConsole, 320);
    }
  };

  if (!window.__cmdConsoleBound) {
    window.__cmdConsoleBound = true;

    document.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (dialog.open) closeConsole();
        else openConsole();
      }
    });

    document.addEventListener('click', (event) => {
      const trigger = (event.target as Element | null)?.closest<HTMLElement>('[data-open-cmd]');
      if (!trigger) return;
      // Safari pointer clicks need not focus buttons. Establish the visible
      // opener before showModal so native close restores focus there.
      // The collapsed compact menu already restores its visible summary.
      if (!trigger.closest('details:not([open])') && trigger.getClientRects().length) {
        trigger.focus({ preventScroll: true });
      }
      openConsole();
    });

    input.addEventListener('input', filterRows);

    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive(activeIdx + 1, true);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive(activeIdx - 1, true);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        void executeRow(visibleRows()[activeIdx]);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeConsole();
      }
    });

    for (const row of allRows) {
      // A dialog can open or reorder under a stationary pointer. Only movement selects a row.
      row.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        const idx = visibleRows().indexOf(row);
        if (idx >= 0 && idx !== activeIdx) setActive(idx);
      });
      row.addEventListener('click', () => {
        void executeRow(row);
      });
    }

    closeBtn?.addEventListener('click', closeConsole);
  }
}

if (typeof window !== 'undefined') {
  document.addEventListener('astro:page-load', initCommandConsole);
  if (document.readyState !== 'loading') {
    initCommandConsole();
  }
}
