/* Inline classic script: contextual links must already be correct when a case
 * first paints, even if its independent interaction module is still loading.
 * Build-time configuration supplies the same finite project and view choices. */
function mountCaseReturn(config) {
  if (window.__portfolioCaseReturn) return;
  const casePattern = /^\/work\/([a-z0-9-]+)\/$/;

  const resolve = (url) => {
    const slug = casePattern.exec(url.pathname)?.[1];
    if (!slug) return null;
    const raw = url.searchParams;
    const from = raw.get('from');
    const at = raw.get('at');
    const result = (href, full, compact, related) => ({ href, full, compact, related });
    const origin = (source, id) => new URLSearchParams({ from: source, at: id });
    const resumeOrigin = from === 'resume' ? (at ?? slug) : null;
    if (resumeOrigin && config.resume.includes(resumeOrigin)) {
      return result(
        '/resume/?at=' + resumeOrigin,
        'Back to résumé',
        'Résumé',
        origin('resume', resumeOrigin),
      );
    }
    if (from === 'home' && config.bench.includes(at)) {
      return result('/#bench-' + at, 'Back to selected work', 'Selected work', origin(from, at));
    }
    if (from === 'home' && (at === 'opening-note' || at === 'channel-sketch')) {
      const params = origin(from, at);
      const sketch = raw.get('sketch');
      const restoreSketch =
        at === 'channel-sketch' && ['los', 'null', 'multipath'].includes(sketch);
      if (restoreSketch) params.set('sketch', sketch);
      return result(
        '/' + (restoreSketch ? '?sketch=' + sketch : '') + '#' + at,
        at === 'opening-note' ? 'Back to the opening note' : 'Back to the channel sketch',
        at === 'opening-note' ? 'Opening note' : 'Channel sketch',
        params,
      );
    }
    if (from === 'home' && at === 'kladde-release') {
      return result(
        '/#kladde-release',
        'Back to the Kladde release',
        'Kladde release',
        origin(from, at),
      );
    }
    if (from === 'home' && config.home.some((id) => at === 'atlas-entry-' + id)) {
      return result('/#' + at, 'Back to the project atlas', 'Project atlas', origin(from, at));
    }
    if (from === 'about' && config.home.includes(at)) {
      return result('/about/#reading-' + at, 'Back to About', 'About', origin(from, at));
    }
    const workTarget = from === 'work' && config.workTargets.includes(at) ? at : null;
    const category = config.categories.includes(raw.get('category')) ? raw.get('category') : 'all';
    let view = raw.get('view');
    const explicitView = config.view.choices.includes(view);
    if (!explicitView && category === 'all' && !workTarget) return null;
    if (!explicitView) {
      try {
        view = localStorage.getItem(config.view.storageKey);
      } catch {}
      if (!config.view.choices.includes(view)) view = config.view.defaultView;
    }
    const related = new URLSearchParams();
    if (category !== 'all') related.set('category', category);
    related.set('view', view);
    const back = new URLSearchParams(related);
    back.set('at', workTarget ?? slug);
    if (workTarget) {
      related.set('from', 'work');
      related.set('at', workTarget);
    }
    return result('/work/?' + back, 'Back to work', 'Projects', related);
  };

  const apply = (doc, url) => {
    const context = resolve(url);
    if (!context) return;
    for (const link of doc.querySelectorAll('[data-work-return], [data-proof-return]')) {
      link.setAttribute('href', context.href);
      const label = link.querySelector('[data-back-label]');
      if (label)
        label.textContent = link.hasAttribute('data-proof-return') ? context.compact : context.full;
    }
    const related = doc.querySelector('[data-related-project]');
    const path = related?.getAttribute('href')?.split('?')[0];
    if (path && casePattern.test(path)) related.setAttribute('href', path + '?' + context.related);
  };

  // On first load, tiny inline calls beside the native case links run as the
  // parser reaches them. On client navigation, the fully parsed destination is
  // updated before swapping it in, not at the delayed astro:page-load event.
  window.__portfolioCaseReturn = apply;
  document.addEventListener('astro:before-swap', (event) => apply(event.newDocument, event.to));
}
