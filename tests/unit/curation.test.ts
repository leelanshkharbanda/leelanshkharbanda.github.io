import { describe, expect, it } from 'vitest';
import {
  archiveProjects,
  featuredProjects,
  homepageProjects,
  getProjectDatum,
  projectOrder,
  resumeProjects,
} from '../../src/data/curation';

import { projectDatums } from '../../src/data/project-datum';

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

  it('keeps all twelve published project codes permanent and bijective', () => {
    const published = {
      'hpc-boost': 'P-01',
      'moe-memory-wall': 'P-02',
      kladde: 'P-03',
      'life-os': 'P-04',
      'chronos-dsp': 'P-05',
      'modulation-studio': 'P-06',
      'cmos-standard-cells': 'P-07',
      'fsm-encoding': 'P-08',
      'speaker-verification': 'P-09',
      'riscv-simulator': 'P-10',
      'university-erp': 'P-11',
      tasveer: 'P-12',
    };
    expect(Object.keys(projectDatums).sort()).toEqual([...projectOrder].sort());
    expect(new Set(Object.values(projectDatums)).size).toBe(projectOrder.length);
    for (const [slug, datum] of Object.entries(published)) {
      expect(getProjectDatum(slug)).toBe(datum);
    }
    expect(() => getProjectDatum('not-a-project')).toThrow();
    expect(() => getProjectDatum('__proto__')).toThrow();
  });

  it('preserves published identity when the presentation order changes', () => {
    // Simulate an editor changing curation; only identity is under test.
    // The exported presentation array is readonly at authoring time.
    const order = projectOrder as unknown as string[];
    const previous = [...order];
    try {
      order.reverse();
      expect(getProjectDatum(order[0]!)).toBe('P-12');
      expect(getProjectDatum(order[order.length - 1]!)).toBe('P-01');
      expect(getProjectDatum('chronos-dsp')).toBe('P-05');
      expect(getProjectDatum('cmos-standard-cells')).toBe('P-07');
    } finally {
      order.splice(0, order.length, ...previous);
    }
  });

  it('orders homepage and featured projects hardware-first with Kladde third', () => {
    expect(homepageProjects).toEqual(['hpc-boost', 'moe-memory-wall', 'chronos-dsp']);
    expect(featuredProjects.slice(0, 3)).toEqual(['hpc-boost', 'moe-memory-wall', 'kladde']);
    expect(archiveProjects[0]).toBe('riscv-simulator');
  });
});
