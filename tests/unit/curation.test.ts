import { describe, expect, it } from 'vitest';
import {
  archiveProjects,
  featuredProjects,
  homepageProjects,
  getProjectDatum,
  projectOrder,
  resumeProjects,
} from '../../src/data/curation';

const allSlugs = [...homepageProjects, ...featuredProjects, ...archiveProjects, ...resumeProjects];

describe('project curation', () => {
  it('keeps the 3 homepage stories, 9 featured works, 3 archive items, and 4 linked résumé projects', () => {
    expect(homepageProjects).toHaveLength(3);
    expect(featuredProjects).toHaveLength(9);
    expect(archiveProjects).toHaveLength(3);
    expect(resumeProjects).toHaveLength(4);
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
    expect(resumeProjects).toEqual([
      'moe-memory-wall',
      'cmos-standard-cells',
      'fsm-encoding',
      'speaker-verification',
    ]);
    expect(resumeProjects).not.toContain('modulation-studio');
  });

  it('uses stable human-readable slugs', () => {
    for (const slug of allSlugs) {
      expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it('identifies a project consistently across Home, Work and case-study surfaces', () => {
    expect(homepageProjects[2]).toBe('chronos-dsp');
    expect(getProjectDatum(homepageProjects[2])).toBe('P-05');
    expect(getProjectDatum('kladde')).toBe('P-03');
    expect(getProjectDatum('cmos-standard-cells')).toBe('P-07');
    expect(new Set(projectOrder.map(getProjectDatum)).size).toBe(projectOrder.length);
    expect(() => getProjectDatum('not-a-project')).toThrow();
  });

  it('orders homepage and featured projects hardware-first with Kladde third', () => {
    expect(homepageProjects).toEqual(['hpc-boost', 'moe-memory-wall', 'chronos-dsp']);
    expect(featuredProjects.slice(0, 3)).toEqual(['hpc-boost', 'moe-memory-wall', 'kladde']);
    expect(archiveProjects[0]).toBe('riscv-simulator');
  });
});
