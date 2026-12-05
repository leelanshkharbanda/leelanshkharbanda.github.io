const initReadingProgress = () => {
  const progress = document.querySelector<HTMLElement>('[data-page-progress]');
  const stage = document.querySelector<HTMLElement>('[data-page-stage]');
  const headings = [...document.querySelectorAll<HTMLElement>('.case-body h2')];
  if (!progress && !stage) return;

  let frame = 0;

  const paint = () => {
    frame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const value = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    progress?.style.setProperty('--page-progress', value.toFixed(4));

    if (!stage || headings.length === 0) return;
    let current = headings[0].textContent?.trim() ?? '';
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top <= window.innerHeight * 0.32) {
        current = heading.textContent?.trim() ?? current;
      }
    }
    if (current && stage.textContent !== current) stage.textContent = current;
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  paint();
};

initReadingProgress();

export {};
