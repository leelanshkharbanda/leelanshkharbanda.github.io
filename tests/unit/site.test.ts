import { describe, expect, it } from 'vitest';
import { site } from '../../src/data/site';

describe('public site facts', () => {
  it('uses the current GitHub identity', () => {
    expect(site.github).toBe('https://github.com/leelanshkharbanda');
    expect(site.github).not.toContain('breaking-byts');
  });

  it('publishes only the intended contact routes', () => {
    expect(site.email).toBe('leelansh24319@iiitd.ac.in');
    expect(site.linkedin).toBe('https://www.linkedin.com/in/leelansh-kharbanda-63a97a235/');
  });

  it('keeps themes specific to the verified domains', () => {
    expect(site.themes).toEqual([
      'Computer architecture',
      'Digital VLSI & RTL',
      'Local-first software',
      'Signal processing',
    ]);
  });
});
