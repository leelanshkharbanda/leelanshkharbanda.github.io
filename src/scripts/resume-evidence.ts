import { registerRouteLifecycle } from './motion-lifecycle';

const RETURN_KEY = 'portfolio-resume-return';

interface ReturnState {
  rowId: string;
  top: number;
  width: number;
  proof: boolean;
}

function readReturn(): ReturnState | null {
  try {
    const state = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? 'null') as ReturnState | null;
    sessionStorage.removeItem(RETURN_KEY);
    return state;
  } catch {
    return null;
  }
}

function rememberReturn(row: HTMLElement, proof: boolean): void {
  try {
    sessionStorage.setItem(
      RETURN_KEY,
      JSON.stringify({
        rowId: row.id,
        top: row.getBoundingClientRect().top,
        width: window.innerWidth,
        proof,
      } satisfies ReturnState),
    );
  } catch {
    // A blocked session store still allows the stable #row return.
  }
}

function headerBottom(): number {
  return document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
}

function keepVisible(row: HTMLElement, target: HTMLElement): void {
  const top = Math.min(
    row.querySelector('h3')?.getBoundingClientRect().top ?? Infinity,
    target.getBoundingClientRect().top,
  );
  const bottom = target.getBoundingClientRect().bottom;
  const safeTop = headerBottom() + 8;
  if (top < safeTop) {
    window.scrollBy({ top: top - safeTop, behavior: 'instant' });
  } else if (bottom > window.innerHeight - 8) {
    window.scrollBy({ top: bottom - window.innerHeight + 8, behavior: 'instant' });
  }
}

export function initResumeEvidence(): void {
  registerRouteLifecycle((signal) => {
    const article = document.querySelector<HTMLElement>('.resume-artifact');
    if (!article) return;

    const proofs = Array.from(
      article.querySelectorAll<HTMLAnchorElement>('[data-resume-proof]'),
    ).flatMap((trigger) => {
      const row = trigger.closest<HTMLElement>('.resume-project');
      const panel = row?.querySelector<HTMLElement>('[data-resume-proof-panel]');
      if (!row || !panel) return [];
      trigger.setAttribute('role', 'button');
      trigger.setAttribute('aria-controls', panel.id);
      trigger.setAttribute('aria-expanded', 'false');
      return [{ trigger, row, panel }];
    });
    type Proof = (typeof proofs)[number];
    let active: Proof | undefined;
    let originScroll = 0;

    function hide(proof: Proof, restore: boolean) {
      proof.panel.hidden = true;
      proof.trigger.setAttribute('aria-expanded', 'false');
      if (active === proof) active = undefined;
      if (restore) {
        proof.trigger.focus({ preventScroll: true });
        window.scrollTo({ top: originScroll, behavior: 'instant' });
        keepVisible(proof.row, proof.trigger);
      }
    }

    function toggle(proof: Proof) {
      if (active === proof) {
        hide(proof, true);
        return;
      }
      // Closing a previous note must not make the trigger the reader just chose jump.
      const triggerTop = proof.trigger.getBoundingClientRect().top;
      if (active) {
        hide(active, false);
        window.scrollBy({
          top: proof.trigger.getBoundingClientRect().top - triggerTop,
          behavior: 'instant',
        });
      }
      originScroll = window.scrollY;
      active = proof;
      proof.panel.hidden = false;
      proof.trigger.setAttribute('aria-expanded', 'true');

      const panelBottom = proof.panel.getBoundingClientRect().bottom;
      const triggerOffset = proof.trigger.getBoundingClientRect().top - headerBottom() - 8;
      if (panelBottom > window.innerHeight - 8 && triggerOffset > 0) {
        window.scrollBy({
          top: Math.min(panelBottom - window.innerHeight + 8, triggerOffset),
          behavior: 'instant',
        });
      }
    }

    for (const proof of proofs) {
      proof.trigger.addEventListener(
        'click',
        (event) => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0
          )
            return;
          event.preventDefault();
          toggle(proof);
        },
        { signal },
      );
      proof.trigger.addEventListener(
        'keydown',
        (event) => {
          if (event.key === ' ') {
            event.preventDefault();
            toggle(proof);
          }
        },
        { signal },
      );
      proof.panel
        .querySelector('[data-resume-proof-close]')
        ?.addEventListener('click', () => hide(proof, true), { signal });
      proof.row.addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape' && active === proof) {
            event.preventDefault();
            hide(proof, true);
          }
        },
        { signal },
      );
    }

    // Record only the source row, never content. Modified clicks open a normal case link.
    article.addEventListener(
      'click',
      (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
          return;
        const link = (event.target as Element).closest<HTMLAnchorElement>(
          '[data-resume-title], [data-resume-full-evidence]',
        );
        const row = link?.closest<HTMLElement>('[id^="resume-project-"]');
        if (link && row) rememberReturn(row, link.hasAttribute('data-resume-full-evidence'));
      },
      { signal },
    );

    // The explicit case Back link works via a stable fragment even without stored state.
    const fragment = window.location.hash.slice(1);
    if (!fragment.startsWith('resume-project-')) return;
    const row = document.getElementById(fragment);
    if (!row || !article.contains(row)) return;
    const stored = readReturn();
    const target =
      (stored?.rowId === row.id && stored.proof
        ? row.querySelector<HTMLElement>('[data-resume-proof]')
        : null) ?? row.querySelector<HTMLElement>('[data-resume-title]');
    if (!target) return;
    const restore = requestAnimationFrame(() => {
      if (signal.aborted) return;
      if (stored?.rowId === row.id && stored.width === window.innerWidth) {
        window.scrollBy({
          top: row.getBoundingClientRect().top - stored.top,
          behavior: 'instant',
        });
      }
      target.focus({ preventScroll: true });
      keepVisible(row, target);
    });
    return () => cancelAnimationFrame(restore);
  });
}
