import { registerRouteLifecycle } from './motion-lifecycle';
import type { WorkCategory } from './site-actions';

type WorkView = 'cards' | 'index';
const workCasePattern = /^\/work\/([a-z0-9-]+)\/$/;

export interface WorkState {
  category: WorkCategory;
  view: WorkView;
}

export function readWorkState(params: URLSearchParams): WorkState {
  const category = params.get('category');
  return {
    category:
      category === 'vlsi' || category === 'dsp' || category === 'systems' ? category : 'all',
    view: params.get('view') === 'index' ? 'index' : 'cards',
  };
}

export function writeWorkState(params: URLSearchParams, { category, view }: WorkState): void {
  if (category === 'all') params.delete('category');
  else params.set('category', category);

  if (view === 'cards') params.delete('view');
  else params.set('view', view);
}

export function getWorkStateQuery(state: WorkState): string {
  const params = new URLSearchParams();
  writeWorkState(params, state);
  return params.toString();
}

export function carryWorkStateToCase(path: string, params: URLSearchParams): string {
  if (!workCasePattern.test(path)) return path;
  const query = getWorkStateQuery(readWorkState(params));
  return query ? `${path}?${query}` : path;
}

export function initWorkReturn(): void {
  registerRouteLifecycle(() => {
    const back = document.querySelector<HTMLAnchorElement>('[data-work-return]');
    const slug = workCasePattern.exec(window.location.pathname)?.[1];
    if (!back || !slug) return;

    const state = readWorkState(new URLSearchParams(window.location.search));
    const query = getWorkStateQuery(state);
    if (query) {
      // A fragment starts a second native scroll that can move focus off the restored row.
      const params = new URLSearchParams(query);
      params.set('at', slug);
      back.href = `/work/?${params}`;
    }
  });
}
