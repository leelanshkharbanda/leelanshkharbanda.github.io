import { gsap } from 'gsap';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { SplitText } from 'gsap/SplitText';
import { isMotionReduced, registerRouteLifecycle } from './motion-lifecycle';

gsap.registerPlugin(SplitText, ScrambleTextPlugin);

registerRouteLifecycle((signal) => {
  if (isMotionReduced()) return;

  const ctx = gsap.context(() => {
    const heroHeading = document.querySelector<HTMLElement>('[data-hero-split]');
    if (heroHeading) {
      void document.fonts.ready.then(() => {
        if (signal.aborted || isMotionReduced()) return;
        SplitText.create(heroHeading, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'hero-line',
          autoSplit: true,
          aria: 'auto',
          onSplit(self) {
            return gsap.from(self.lines, {
              yPercent: 105,
              opacity: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: 'expo.out',
              clearProps: 'transform',
            });
          },
        });
      });
    }

    const scrambles = document.querySelectorAll<HTMLElement>('[data-scramble]');
    for (const el of scrambles) {
      const targetText = el.dataset.scrambleText ?? el.textContent?.trim() ?? '';
      if (!targetText) continue;
      gsap.to(el, {
        duration: 0.45,
        scrambleText: {
          text: targetText,
          chars: '01ABCDEF·—',
          revealDelay: 0.08,
          tweenLength: false,
        },
        overwrite: 'auto',
      });
    }
  });

  return () => {
    ctx.revert();
  };
});
