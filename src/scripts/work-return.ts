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
    const back = document.querySelector<HTMLAnchorElement>('[data-work-return]');
    const slug = workCasePattern.exec(window.location.pathname)?.[1];
    if (!back || !slug) return;

    const raw = new URLSearchParams(window.location.search);
    if (
      raw.get('from') === 'resume' &&
      (slug === 'hpc-boost' || resumeProjects.some((project) => project === slug))
    ) {
      // Use an explicit return query so a browser's native fragment scroll
      // cannot undo the restored résumé focus and position after the swap.
      back.href = `/resume/?at=${slug}`;
      const label = back.querySelector<HTMLElement>('[data-back-label]');
      if (label) label.textContent = 'Back to résumé';
      return;
    }

    const state = readWorkState(raw, getSavedWorkView());
    const explicitView = raw.get('view') === 'cards' || raw.get('view') === 'index';
    if (explicitView || state.category !== 'all') {
      // A fragment starts a second native scroll that can move focus off the restored row.
      const params = new URLSearchParams(getWorkStateQuery(state));
      params.set('at', slug);
      back.href = `/work/?${params}`;
    }
  });
}
