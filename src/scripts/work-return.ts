import { resumeProjects } from '../data/curation';
import { registerRouteLifecycle } from './motion-lifecycle';
import type { WorkCategory } from './site-actions';

type WorkView = 'cards' | 'index';
const WORK_VIEW_KEY = 'portfolio-work-view';

export function getSavedWorkView(): WorkView {
  try {
    return localStorage.getItem(WORK_VIEW_KEY) === 'cards' ? 'cards' : 'index';
  } catch {
    return 'index';
  }
}

export function saveWorkView(view: WorkView): void {
  try {
    localStorage.setItem(WORK_VIEW_KEY, view);
  } catch {
    /* URL keeps current view when storage is blocked. */
  }
}
const workCasePattern = /^\/work\/([a-z0-9-]+)\/$/;

export interface WorkState {
  category: WorkCategory;
  view: WorkView;
}

export function readWorkState(params: URLSearchParams, defaultView: WorkView = 'index'): WorkState {
  const category = params.get('category');
  const view = params.get('view');
  return {
    category:
      category === 'vlsi' || category === 'dsp' || category === 'systems' ? category : 'all',
    view: view === 'index' || view === 'cards' ? view : defaultView,
  };
}

export function writeWorkState(params: URLSearchParams, { category, view }: WorkState): void {
  if (category === 'all') params.delete('category');
  else params.set('category', category);

  params.set('view', view);
}

export function getWorkStateQuery(state: WorkState): string {
  const params = new URLSearchParams();
  writeWorkState(params, state);
  return params.toString();
}

export function carryWorkStateToCase(path: string, params: URLSearchParams): string {
  if (!workCasePattern.test(path)) return path;
  const query = getWorkStateQuery(readWorkState(params, getSavedWorkView()));
  return query ? `${path}?${query}` : path;
}

export function initWorkReturn(): void {
  registerRouteLifecycle(() => {
    const backs = [
      ...document.querySelectorAll<HTMLAnchorElement>('[data-work-return], [data-proof-return]'),
    ];
    const slug = workCasePattern.exec(window.location.pathname)?.[1];
    if (!backs.length || !slug) return;
    const updateBack = (href: string, fullLabel: string, compactLabel: string) => {
      for (const back of backs) {
        back.href = href;
        const label = back.querySelector<HTMLElement>('[data-back-label]');
        if (label)
          label.textContent = back.hasAttribute('data-proof-return') ? compactLabel : fullLabel;
      }
    };

    const raw = new URLSearchParams(window.location.search);
    const related = document.querySelector<HTMLAnchorElement>('[data-related-project]');
    const relatedPath = related?.getAttribute('href');
    const carryRelated = (params: URLSearchParams) => {
      if (related && relatedPath && workCasePattern.test(relatedPath)) {
        related.href = `${relatedPath}?${params}`;
      }
    };

    const resumeOrigin = raw.get('from') === 'resume' ? (raw.get('at') ?? slug) : null;
    if (
      resumeOrigin &&
      (resumeOrigin === 'hpc-boost' || resumeProjects.some((project) => project === resumeOrigin))
    ) {
      // After a related detour, return to the actual originating résumé row, not the new case.
      updateBack(`/resume/#resume-project-${resumeOrigin}`, 'Back to résumé', 'Résumé');
      carryRelated(new URLSearchParams({ from: 'resume', at: resumeOrigin }));
      return;
    }

    const homeOrigin = raw.get('from') === 'home' ? raw.get('at') : null;
    const benchSlugs = ['cmos-standard-cells', 'fsm-encoding', 'speaker-verification'];
    if (homeOrigin && benchSlugs.includes(homeOrigin)) {
      updateBack(`/#bench-${homeOrigin}`, 'Back to selected work', 'Selected work');
      carryRelated(new URLSearchParams({ from: 'home', at: homeOrigin }));
      return;
    }

    const state = readWorkState(raw, getSavedWorkView());
    const explicitView = raw.get('view') === 'cards' || raw.get('view') === 'index';
    if (explicitView || state.category !== 'all') {
      // A fragment starts a second native scroll that can move focus off the restored row.
      const params = new URLSearchParams(getWorkStateQuery(state));
      carryRelated(params);
      params.set('at', slug);
      updateBack(`/work/?${params}`, 'Back to work', 'Projects');
    }
  });
}
