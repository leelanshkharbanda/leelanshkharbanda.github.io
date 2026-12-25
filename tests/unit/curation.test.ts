import { describe, expect, it } from 'vitest';
import {
  archiveProjects,
  featuredProjects,
  homepageProjects,
  resumeProjects,
} from '../../src/data/curation';

const allSlugs = [...homepageProjects, ...featuredProjects, ...archiveProjects, ...resumeProjects];

describe('project curation', () => {
  it('keeps the approved 3 / 6 / 3 structure with a 5-item résumé selection', () => {
    expect(homepageProjects).toHaveLength(3);
    expect(featuredProjects).toHaveLength(6);
    expect(archiveProjects).toHaveLength(3);
    expect(resumeProjects).toHaveLength(5);
  });

  it('keeps homepage projects inside the featured set without other duplicates', () => {
    expect(new Set(featuredProjects).size).toBe(featuredProjects.length);
    expect(new Set(archiveProjects).size).toBe(archiveProjects.length);
    expect(new Set(resumeProjects).size).toBe(resumeProjects.length);
    const featured = new Set<string>(featuredProjects);
    expect(archiveProjects.some((slug) => featured.has(slug))).toBe(false);
    for (const slug of homepageProjects) {
      expect(featuredProjects).toContain(slug);
    }
    for (const slug of resumeProjects) {
      expect(featuredProjects).toContain(slug);
    }
    expect(resumeProjects).toContain('kladde');
    expect(resumeProjects).not.toContain('modulation-studio');
  });

  it('uses stable human-readable slugs', () => {
    for (const slug of allSlugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it('orders homepage and featured projects hardware-first with Kladde third', () => {
    expect(homepageProjects).toEqual(['hpc-boost', 'life-os', 'chronos-dsp']);
    expect(featuredProjects.slice(0, 3)).toEqual(['hpc-boost', 'moe-memory-wall', 'kladde']);
    expect(archiveProjects[0]).toBe('riscv-simulator');
  });
});
