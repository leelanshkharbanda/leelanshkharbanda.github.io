import { registerRouteLifecycle } from './motion-lifecycle';

const key = 'atlas-evidence-shortlist';
registerRouteLifecycle((signal) => {
  const pocket = document.querySelector<HTMLElement>('[data-atlas-pocket]');
  const grid = document.querySelector<HTMLElement>('[data-work-grid]');
  const toggle = document.querySelector<HTMLButtonElement>('[data-pocket-toggle]');
  if (!pocket || !grid || !toggle) return;
  const entries = [...pocket.querySelectorAll<HTMLElement>('[data-pocket-entry]')];
  const buttons = [...grid.querySelectorAll<HTMLButtonElement>('[data-pocket-keep]')];
  const status = pocket.querySelector<HTMLElement>('[data-pocket-status]');
  const known = entries.map((entry) => entry.dataset.pocketEntry!);
  let kept: string[] = [];
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    if (Array.isArray(parsed))
      kept = [
        ...new Set(
          parsed.filter((id): id is string => typeof id === 'string' && known.includes(id)),
        ),
      ].slice(0, 2);
  } catch {
    // A blocked or corrupt store never prevents browsing projects.
  }
  let open = kept.length > 0;
  function render() {
    if (!pocket || !grid || !toggle) return;
    toggle.setAttribute('aria-expanded', String(open));
    pocket.hidden = !open;
    grid.toggleAttribute('data-pocket-active', open);
    for (const entry of entries) entry.hidden = !kept.includes(entry.dataset.pocketEntry!);
    for (const button of buttons) {
      const selected = kept.includes(button.dataset.pocketKeep!);
      button.hidden = !open;
      button.setAttribute('aria-pressed', String(selected));
      const label = selected ? 'Kept ✓' : 'Keep';
      button.textContent = label;
      button.setAttribute('aria-label', `${label} ${button.dataset.pocketTitle}`);
      button.setAttribute('aria-disabled', String(!selected && kept.length === 2));
    }
    if (status)
      status.textContent =
        kept.length === 2
          ? 'Two projects kept. Remove one to choose another.'
          : kept.length === 1
            ? 'One project kept. You can keep one more.'
            : '';
  }
  function save(next: string[]) {
    kept = next;
    try {
      sessionStorage.setItem(key, JSON.stringify(kept));
    } catch {}
    render();
  }
  toggle.hidden = false;
  toggle.addEventListener(
    'click',
    () => {
      open = !open;
      render();
    },
    { signal },
  );
  for (const button of buttons) {
    button.addEventListener(
      'click',
      () => {
        const id = button.dataset.pocketKeep!;
        if (kept.includes(id)) save(kept.filter((entry) => entry !== id));
        else if (kept.length < 2) save([...kept, id]);
      },
      { signal },
    );
  }
  for (const button of pocket.querySelectorAll<HTMLButtonElement>('[data-pocket-remove]')) {
    button.addEventListener(
      'click',
      () => {
        save(kept.filter((id) => id !== button.dataset.pocketRemove));
        toggle.focus();
      },
      { signal },
    );
  }
  render();
});
