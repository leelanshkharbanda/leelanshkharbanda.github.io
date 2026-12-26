import { resumeProjects } from '../data/curation';
import { registerRouteLifecycle } from './motion-lifecycle';
import type { WorkCategory } from './site-actions';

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
    category:
      category === 'vlsi' || category === 'dsp' || category === 'systems' ? category : 'all',
    view: workViewPolicy.choices.find((choice) => choice === view) ?? defaultView,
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
      // A query restores the original row without a competing native fragment scroll.
      updateBack(`/resume/?at=${resumeOrigin}`, 'Back to résumé', 'Résumé');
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

    const source = raw.get('from');
    const at = raw.get('at');
    if (source === 'home' && (at === 'opening-note' || at === 'channel-sketch')) {
      const params = new URLSearchParams({ from: source, at });
      const sketch = raw.get('sketch');
      const restoreSketch =
        at === 'channel-sketch' && sketch && ['los', 'null', 'multipath'].includes(sketch);
      if (restoreSketch) params.set('sketch', sketch);
      updateBack(
        '/' + (restoreSketch ? '?sketch=' + sketch : '') + '#' + at,
        at === 'opening-note' ? 'Back to the opening note' : 'Back to the channel sketch',
        at === 'opening-note' ? 'Opening note' : 'Channel sketch',
      );
      carryRelated(params);
      return;
    }
    if (source === 'about' && at && ['chronos-dsp', 'hpc-boost', 'moe-memory-wall'].includes(at)) {
      updateBack('/about/#reading-' + at, 'Back to About', 'About');
      carryRelated(new URLSearchParams({ from: source, at }));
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
