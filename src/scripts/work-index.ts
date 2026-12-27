import { gsap } from 'gsap';
import { attachClipPill } from './header-nav';
import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';
import type { WorkCategory } from './site-actions';
import {
  getSavedWorkView,
  getWorkStateQuery,
  readWorkState,
  saveWorkView,
  writeWorkState,
  workReturnTargets,
  workViewPolicy,
} from './work-return';

let flip: typeof import('gsap/Flip').Flip | null = null;
let flipLoading: Promise<void> | null = null;
function prepareFlip(): void {
  if (flip || flipLoading || isMotionReduced()) return;
  flipLoading = import('gsap/Flip')
    .then(({ Flip }) => {
      gsap.registerPlugin(Flip);
      flip = Flip;
    })
    .catch(() => {
      // Missing animation never blocks the native state transition.
      flipLoading = null;
    });
}

registerRouteLifecycle((signal) => {
  const grid = document.querySelector<HTMLElement>('[data-work-grid]');
  const toolbar = document.querySelector<HTMLElement>('[data-work-toolbar]');
  if (!grid || !toolbar) return;

  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>('.atlas-header');
  const headerHeight = () => header?.getBoundingClientRect().height ?? 0;
  const toolbarHeight = () => toolbar.getBoundingClientRect().height;
  const syncStickyClearance = () => {
    // At large text or a short viewport, two stacked sticky surfaces can
    // consume the reading area. Keep the native toolbar in flow instead.
    toolbar.toggleAttribute(
      'data-work-toolbar-static',
      headerHeight() + toolbarHeight() > window.innerHeight * 0.42,
    );
    const clearance =
      headerHeight() + (toolbar.hasAttribute('data-work-toolbar-static') ? 0 : toolbarHeight());
    root.style.setProperty('--work-clearance', `${Math.ceil(clearance + 12)}px`);
  };
  const toolbarObserver = new ResizeObserver(syncStickyClearance);
  toolbarObserver.observe(toolbar);
  if (header) toolbarObserver.observe(header);
  window.addEventListener('resize', syncStickyClearance, { signal });
  syncStickyClearance();
  grid.addEventListener(
    'focusin',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      requestAnimationFrame(() => {
        if (signal.aborted || document.activeElement !== target) return;
        const stickyBottom = toolbar.hasAttribute('data-work-toolbar-static')
          ? headerHeight()
          : Math.max(headerHeight(), toolbar.getBoundingClientRect().bottom);
        const rect = target.getBoundingClientRect();
        if (rect.top < stickyBottom + 8)
          window.scrollBy({ top: rect.top - stickyBottom - 8, behavior: 'instant' });
      });
    },
    { signal },
  );

  const filterButtons = [...toolbar.querySelectorAll<HTMLButtonElement>('[data-work-filter]')];
  const viewButtons = [...toolbar.querySelectorAll<HTMLButtonElement>('[data-view-btn]')];
  const items = [...grid.querySelectorAll<HTMLElement>('[data-work-item]')];
  const featuredHeading = grid.querySelector<HTMLElement>('[data-work-section-heading="featured"]');
  const archiveHeading = grid.querySelector<HTMLElement>('[data-work-section-heading="archive"]');
  const featuredList = grid.querySelector<HTMLElement>('[data-featured-list]');
  const archiveList = grid.querySelector<HTMLElement>('[data-archive-list]');
  const status = document.querySelector<HTMLElement>('[data-work-status]');
  const caseLinks = items.flatMap((item) => {
    const path = `/work/${item.dataset.flipId}/`;
    return [...item.querySelectorAll<HTMLAnchorElement>('a')].flatMap((link) =>
      link.getAttribute('href') === path ? [{ link, path }] : [],
    );
  });

  const filterWrap = toolbar.querySelector<HTMLElement>('[data-filter-wrap]');
  const filterOverlay = toolbar.querySelector<HTMLElement>('[data-filter-overlay]');

  let activeCategory: WorkCategory = 'all';
  let activeView: 'cards' | 'index' = 'index';
  let activeFlip: gsap.core.Timeline | null = null;
  const leaf = document.querySelector<HTMLElement>('[data-work-leaf]');
  const leafContent = leaf?.querySelector<HTMLElement>('[data-work-leaf-content]');
  const leafTemplates = [
    ...(leaf?.querySelectorAll<HTMLTemplateElement>('[data-leaf-template]') ?? []),
  ];
  const leafDesktop = window.matchMedia('(min-width: 1180px)');

  const showLeaf = (item: HTMLElement | undefined) => {
    const id = item?.dataset.flipId;
    if (!leafDesktop.matches || !id || !leaf || !leafContent || id === leaf.dataset.leafProject)
      return;
    const source = leafTemplates.find((template) => template.dataset.leafTemplate === id);
    if (!source) return;
    leafContent.replaceChildren(source.content.cloneNode(true));
    leaf.dataset.leafProject = id;
    for (const candidate of items)
      candidate.toggleAttribute('data-leaf-active', candidate === item);
  };

  const followRow = (event: Event) => {
    if (!leafDesktop.matches || activeView !== 'index' || !(event.target instanceof Element))
      return;
    const row = event.target.closest('.work-item__row');
    const item = row?.closest<HTMLElement>('[data-work-item]');
    if (item && !item.classList.contains('is-hidden')) showLeaf(item);
  };
  grid.addEventListener('pointermove', followRow, { signal, passive: true });
  grid.addEventListener('focusin', followRow, { signal });
  leafDesktop.addEventListener(
    'change',
    () => {
      if (activeView === 'index') {
        const focused = document.activeElement?.closest<HTMLElement>('[data-work-item]');
        showLeaf(
          focused && !focused.classList.contains('is-hidden')
            ? focused
            : items.find((item) => !item.classList.contains('is-hidden')),
        );
      }
    },
    { signal },
  );

  const syncRowTabindex = () => {
    const isIndex = activeView === 'index';
    for (const item of items) {
      const row = item.querySelector<HTMLAnchorElement>('.work-item__row');
      const cardLinks = item.querySelectorAll<HTMLElement>(
        '.work-item__card a, .work-item__card button, .work-item__card summary',
      );
      if (row) row.tabIndex = isIndex && !item.classList.contains('is-hidden') ? 0 : -1;
      for (const el of cardLinks) {
        if (isIndex) el.setAttribute('tabindex', '-1');
        else el.removeAttribute('tabindex');
      }
    }
  };

  const persistURLState = () => {
    const url = new URL(window.location.href);
    writeWorkState(url.searchParams, { category: activeCategory, view: activeView });
    url.searchParams.delete('at');
    if (url.href !== window.location.href) {
      window.history.replaceState(window.history.state, '', url);
    }
  };

  const applyDOMState = (nextCategory: WorkCategory, nextView: 'cards' | 'index') => {
    activeCategory = nextCategory;
    activeView = nextView;
    grid.dataset.view = nextView;

    let featuredVisible = 0;
    let archiveVisible = 0;

    for (const item of items) {
      const matches = nextCategory === 'all' || item.dataset.category === nextCategory;
      item.classList.toggle('is-hidden', !matches);
      if (matches) {
        if (featuredList?.contains(item)) featuredVisible += 1;
        if (archiveList?.contains(item)) archiveVisible += 1;
      }
    }

    if (featuredHeading) {
      featuredHeading.hidden = nextView === 'index' || featuredVisible === 0;
    }
    if (archiveHeading) {
      archiveHeading.hidden = nextView === 'index' || archiveVisible === 0;
    }
    if (featuredList) featuredList.classList.toggle('is-empty', featuredVisible === 0);
    if (archiveList) archiveList.classList.toggle('is-empty', archiveVisible === 0);

    for (const btn of filterButtons) {
      btn.setAttribute('aria-pressed', btn.dataset.workFilter === nextCategory ? 'true' : 'false');
    }
    for (const btn of viewButtons) {
      btn.setAttribute('aria-pressed', btn.dataset.viewBtn === nextView ? 'true' : 'false');
    }

    syncRowTabindex();
    if (
      nextView === 'index' &&
      !items.some(
        (item) =>
          item.dataset.flipId === leaf?.dataset.leafProject &&
          !item.classList.contains('is-hidden'),
      )
    ) {
      showLeaf(items.find((item) => !item.classList.contains('is-hidden')));
    }

    const state = { category: nextCategory, view: nextView };
    const query = getWorkStateQuery(state);
    const discovery = document.querySelector<HTMLAnchorElement>('[data-work-discovery]');
    if (discovery)
      discovery.href = `/work/moe-memory-wall/?${getWorkStateQuery(state, workReturnTargets.discovery)}#prefetch-comparison`;
    for (const { link, path } of caseLinks) {
      link.href = query ? `${path}?${query}` : path;
    }

    if (status) {
      const visibleCount = featuredVisible + archiveVisible;
      status.textContent = `Showing ${visibleCount} project${visibleCount === 1 ? '' : 's'} in ${nextView} view.`;
    }
  };

  const transitionTo = (nextCategory: WorkCategory, nextView: 'cards' | 'index') => {
    if (nextCategory === activeCategory && nextView === activeView) return;

    if (activeFlip) {
      // Complete the old view morph so Flip restores its layout properties,
      // even if a new input arrives before its animation has finished.
      const interrupted = activeFlip;
      interrupted.progress(1).kill();
      activeFlip = null;
    }

    // A domain change is a new lookup, not a rearrangement of the same rows.
    // Commit it synchronously: outgoing titles must never overlap the new set.
    if (nextCategory !== activeCategory) {
      const toolbarBottom = toolbar.getBoundingClientRect().bottom;
      const wasBelowStart = grid.getBoundingClientRect().top < toolbarBottom - 12;
      grid.style.minHeight = '';
      applyDOMState(nextCategory, nextView);
      if (wasBelowStart) {
        window.scrollTo({
          top: Math.max(0, window.scrollY + grid.getBoundingClientRect().top - toolbarBottom - 12),
          behavior: 'instant',
        });
      }
      return;
    }

    if (isMotionReduced() || !flip) {
      // Do not wait for an animation chunk before changing an ordinary view.
      prepareFlip();
      applyDOMState(nextCategory, nextView);
      grid.style.minHeight = '';
      return;
    }

    grid.style.minHeight = `${grid.offsetHeight}px`;
    const state = flip.getState(items, { props: 'opacity' });
    applyDOMState(nextCategory, nextView);

    activeFlip = flip.from(state, {
      targets: items,
      duration: 0.42,
      ease: 'power3.out',
      absolute: '.work-item',
      absoluteOnLeave: true,
      nested: true,
      stagger: 0.02,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { opacity: 0, scale: 0.97 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.28,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          },
        ),
      onLeave: (elements) =>
        gsap.to(elements, { opacity: 0, scale: 0.97, duration: 0.2, ease: 'power2.in' }),
      onComplete: () => {
        grid.style.minHeight = '';
        activeFlip = null;
      },
    });
  };

  let stopFilterClip: (() => void) | undefined;
  if (filterWrap && filterOverlay) {
    stopFilterClip = attachClipPill(
      filterWrap,
      filterOverlay,
      filterButtons,
      signal,
      () =>
        filterButtons.find((btn) => btn.getAttribute('aria-pressed') === 'true') ??
        filterButtons[0] ??
        null,
    );
  }

  const prepareOnIntent = (event: Event) => {
    if (
      event.target instanceof Element &&
      event.target.closest('[data-work-filter], [data-view-btn]')
    ) {
      prepareFlip();
    }
  };
  // Actual movement, not incidental pointer-enter caused by a route paint.
  toolbar.addEventListener('pointermove', prepareOnIntent, { signal });
  toolbar.addEventListener('focusin', prepareOnIntent, { signal });

  for (const btn of filterButtons) {
    btn.addEventListener(
      'click',
      () => {
        const nextCat = (btn.dataset.workFilter ?? 'all') as WorkCategory;
        transitionTo(nextCat, activeView);
        persistURLState();
      },
      { signal },
    );
  }

  for (const btn of viewButtons) {
    btn.addEventListener(
      'click',
      () => {
        const nextView = (btn.dataset.viewBtn ?? 'cards') as 'cards' | 'index';
        transitionTo(activeCategory, nextView);
        saveWorkView(nextView);
        persistURLState();
      },
      { signal },
    );
  }

  window.addEventListener(
    'work:filter',
    (event) => {
      const cat = (event as CustomEvent<{ category?: WorkCategory }>).detail?.category ?? 'all';
      transitionTo(cat, activeView);
      persistURLState();
    },
    { signal },
  );

  document.addEventListener(
    'keydown',
    (event) => {
      if (
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !(document.activeElement instanceof HTMLInputElement) &&
        !(document.activeElement instanceof HTMLTextAreaElement)
      ) {
        event.preventDefault();
        toolbar.querySelector<HTMLButtonElement>('[data-open-cmd]')?.click();
      }
    },
    { signal },
  );

  const params = new URLSearchParams(window.location.search);
  const resolvedView = grid.hasAttribute('data-work-view-resolved')
    ? workViewPolicy.choices.find((view) => view === grid.dataset.view)
    : undefined;
  const initial = readWorkState(params, resolvedView ?? getSavedWorkView());
  applyDOMState(initial.category, initial.view);

  const returnAt = params.get('at');
  const item = items.find((candidate) => candidate.dataset.flipId === returnAt);
  const returnedItem = item && !item.classList.contains('is-hidden') ? item : null;
  const activeFilter = filterButtons.find(
    (button) => button.dataset.workFilter === initial.category,
  );
  const discovery = grid.querySelector<HTMLElement>('[data-work-discovery]');
  const returnedControl =
    returnAt === workReturnTargets.search
      ? toolbar.querySelector<HTMLElement>('[data-open-cmd]')
      : returnAt === workReturnTargets.discovery
        ? discovery?.closest('.is-hidden')
          ? activeFilter
          : discovery
        : item && !returnedItem
          ? activeFilter
          : null;
  const restoreFrame =
    returnedItem || returnedControl
      ? window.requestAnimationFrame(() => {
          // Measure after the swapped Work stylesheet and selected view have laid out.
          const target = returnedItem
            ? returnedItem.querySelector<HTMLElement>(
                initial.view === 'index' ? '.work-item__row' : '.work-item__card h3 a',
              )
            : returnedControl;
          if (signal.aborted || !target?.isConnected) return;
          const inToolbar = toolbar.contains(target);
          const position = returnedItem ?? (inToolbar ? toolbar : target);
          const top = position.getBoundingClientRect().top + window.scrollY;
          const toolbarStatic = toolbar.hasAttribute('data-work-toolbar-static');
          const offset = headerHeight() + (inToolbar || toolbarStatic ? 0 : toolbarHeight()) + 12;
          window.scrollTo({ top: Math.max(0, top - offset), behavior: 'instant' });
          target.focus({ preventScroll: true });
        })
      : null;

  return () => {
    if (restoreFrame !== null) window.cancelAnimationFrame(restoreFrame);
    activeFlip?.kill();
    grid.style.minHeight = '';
    stopFilterClip?.();
    toolbarObserver.disconnect();
    root.style.removeProperty('--work-clearance');
  };
});
