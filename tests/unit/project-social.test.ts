import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { projectOrder } from '../../src/data/curation';
import { getProjectSocialMetadata, projectSocialCards } from '../../src/data/project-social';

describe('project social previews', () => {
  it('includes one distinct optimized image and truthful alternative text per published case', async () => {
    expect(Object.keys(projectSocialCards).sort()).toEqual([...projectOrder].sort());
    for (const slug of projectOrder) {
      const metadata = getProjectSocialMetadata(slug);
      const copy = projectSocialCards[slug];
      expect(metadata.image).toBe(`/og/${slug}.png`);
      expect(metadata.alt).toContain(copy.title.join(' '));
      expect(metadata.alt).toContain(copy.result);
      expect(metadata.alt).toContain(copy.qualifier);
      expect(metadata.alt).toContain(copy.detail);
      const bytes = readFileSync(join(process.cwd(), 'public', metadata.image));
      const image = await sharp(bytes).metadata();
      expect(image.width).toBe(1200);
      expect(image.height).toBe(630);
      expect(image.format).toBe('png');
      expect(bytes.length).toBeLessThanOrEqual(64 * 1024);
    }
  });

  it('preserves measured, simulated, development and artifact evidence limits', () => {
    expect(getProjectSocialMetadata('hpc-boost').alt).toMatch(
      /Earlier held-out study.*not the later iSES paper result/,
    );
    expect(getProjectSocialMetadata('cmos-standard-cells').alt).toContain('Extracted simulation');
    expect(getProjectSocialMetadata('moe-memory-wall').alt).toContain('Simulated decode speedup');
    expect(getProjectSocialMetadata('speaker-verification').alt).toMatch(
      /Raw development EER.*synthetic noise/,
    );
    expect(getProjectSocialMetadata('fsm-encoding').alt).toContain('not physical PPA');
    expect(getProjectSocialMetadata('riscv-simulator').alt).toContain('not cycle timing');
    expect(() => getProjectSocialMetadata('not-a-project')).toThrow();
  });
});
