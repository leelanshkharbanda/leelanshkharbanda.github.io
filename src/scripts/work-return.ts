import type { WorkCategory } from './site-actions';

export const workCategories = ['vlsi', 'dsp', 'systems'] as const;

// Distinct Work controls need a distinct
// return target. Ordinary row links keep the selected project's identity.
export const workReturnTargets = {
  search: 'work-search',
  discovery: 'work-discovery',
} as const;
type WorkReturnTarget = (typeof workReturnTargets)[keyof typeof workReturnTargets];

export const workViewPolicy = {
  storageKey: 'portfolio-work-view',
  choices: ['index', 'cards'],
  defaultView: 'index',
} as const;
type WorkView = (typeof workViewPolicy.choices)[number];

export function getSavedWorkView(): WorkView {
  try {
    const saved = localStorage.getItem(workViewPolicy.storageKey);
    return workViewPolicy.choices.find((view) => view === saved) ?? workViewPolicy.defaultView;
  } catch {
    return workViewPolicy.defaultView;
  }
}

export function saveWorkView(view: WorkView): void {
  try {
    localStorage.setItem(workViewPolicy.storageKey, view);
  } catch {
    /* URL keeps current view when storage is blocked. */
  }
}
const workCasePattern = /^\/work\/([a-z0-9-]+)\/$/;

export interface WorkState {
  category: WorkCategory;
  view: WorkView;
}

export function readWorkState(
  params: URLSearchParams,
  defaultView: WorkView = workViewPolicy.defaultView,
): WorkState {
  const category = params.get('category');
  const view = params.get('view');
  return {
    category: workCategories.find((candidate) => category === candidate) ?? 'all',
    view: workViewPolicy.choices.find((choice) => choice === view) ?? defaultView,
  };
}

export function writeWorkState(params: URLSearchParams, { category, view }: WorkState): void {
  if (category === 'all') params.delete('category');
  else params.set('category', category);

  params.set('view', view);
}

export function getWorkStateQuery(state: WorkState, target?: WorkReturnTarget): string {
  const params = new URLSearchParams();
  writeWorkState(params, state);
  if (target) {
    params.set('from', 'work');
    params.set('at', target);
  }
  return params.toString();
}

export function carryWorkStateToCase(
  path: string,
  params: URLSearchParams,
  target?: WorkReturnTarget,
): string {
  if (!workCasePattern.test(path)) return path;
  const query = getWorkStateQuery(readWorkState(params, getSavedWorkView()), target);
  return query ? `${path}?${query}` : path;
}
