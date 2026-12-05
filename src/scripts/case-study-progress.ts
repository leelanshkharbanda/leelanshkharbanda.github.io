// Scroll progress ruler and stage rail for case-study pages.
// The ruler fills with page scroll. The rail marks the section in view.
// Both are inert under reduced motion or when the page has no case body.

const caseMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const isReduced = () =>
  caseMotionQuery.matches || document.documentElement.dataset.motion === 'reduced';

const initCaseStudyProgress = () => {
  const ruler = document.querySelector<HTMLElement>('[data-case-progress]');
  const body = document.querySelector<HTMLElement>('.case-body');
  if (!ruler || !body) return;

  const sections = [...body.querySelectorAll<HTMLElement>('[data-stage]')];
  const rail = document.querySelectorAll<HTMLElement>('[data-stage-link]');

  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    ruler.style.transform = `scaleX(${ratio})`;

    if (isReduced() || sections.length === 0) return;
    const mark = window.innerHeight * 0.35;
    let active = 0;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= mark) active = index;
    });
    rail.forEach((link, index) => {
      if (index === active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
};

initCaseStudyProgress();
