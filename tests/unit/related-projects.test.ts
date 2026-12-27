import { describe, expect, it } from 'vitest';
import { projectOrder } from '../../src/data/curation';
import { projectTechMeta } from '../../src/data/project-meta';
import { getRelatedProject } from '../../src/data/related-projects';

describe('related project curation', () => {
  it('provides a concrete comparison to another published case in the same domain for every project', () => {
    for (const slug of projectOrder) {
      const related = getRelatedProject(slug);
      expect(projectOrder).toContain(related.slug);
      expect(related.slug).not.toBe(slug);
      expect(projectTechMeta[related.slug]?.category).toBe(projectTechMeta[slug]?.category);
      expect(related.reason.trim().length).toBeGreaterThan(45);
    }
  });

  it('chooses evidence-grounded comparisons rather than visual ordering', () => {
    expect(getRelatedProject('moe-memory-wall').slug).toBe('hpc-boost');
    expect(getRelatedProject('riscv-simulator').slug).toBe('fsm-encoding');
    expect(getRelatedProject('speaker-verification').slug).toBe('modulation-studio');
    expect(getRelatedProject('tasveer').slug).toBe('kladde');
    expect(() => getRelatedProject('not-a-project')).toThrow();
  });
});
