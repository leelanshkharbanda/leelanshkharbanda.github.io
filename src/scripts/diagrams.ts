import { registerRouteLifecycle } from './motion-lifecycle';

registerRouteLifecycle(() => {
  const visuals = [...document.querySelectorAll<HTMLElement>('.project-visual__root')];
  if (visuals.length === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target instanceof HTMLElement) {
          entry.target.dataset.inView = entry.isIntersecting ? 'true' : 'false';
        }
      }
    },
    { threshold: 0.05 },
  );

  for (const visual of visuals) {
    observer.observe(visual);
  }

  return () => {
    observer.disconnect();
  };
});
