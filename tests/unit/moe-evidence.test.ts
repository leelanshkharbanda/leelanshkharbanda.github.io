import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  moeEvidence,
  decodeLatencyDisplay,
  decodeSpeedupDisplay,
} from '../../src/data/moe-evidence';
import { projectTechMeta } from '../../src/data/project-meta';
import { projectSocialCards } from '../../src/data/project-social';
import { resumeProjectDetails } from '../../src/data/resume-evidence';
import {
  defaultFindingValue,
  readFindingParameter,
  updatedFindingUrl,
} from '../../src/lib/finding-url';

const { conditions, tinyMoeProse, calibrated, uniform, resultsSource } = moeEvidence;
const { lru, stMoe, specHybrid } = tinyMoeProse;

describe('MoE simulator evidence contract', () => {
  it('retains the three same-workload policy observations and reported precision', () => {
    expect(conditions).toEqual({ batch: 1, gpu: 'H100', memoryGB: 80, cacheExperts: 64 });
    expect(
      [lru, stMoe, specHybrid].map(({ id, totalMs, stallMs }) => ({ id, totalMs, stallMs })),
    ).toEqual([
      { id: 'lru', totalMs: 21.18, stallMs: 10.85 },
      { id: 'st-moe', totalMs: 21.63, stallMs: 11.3 },
      { id: 'spec-hybrid', totalMs: 16.65, stallMs: 6.32 },
    ]);
    expect(stMoe.extraTrafficPercent.toFixed(1)).toBe('23.3');
    expect(specHybrid.extraTrafficPercent.toFixed(1)).toBe('5.0');
    // Preserve the reported percentage, rather than recomputing it from rounded row values.
    expect(specHybrid.waitReductionPercent.toFixed(1)).toBe('41.7');
    expect(decodeSpeedupDisplay(specHybrid.speedup)).toBe('1.27×');
    expect(lru.totalMs / specHybrid.totalMs).toBeCloseTo(specHybrid.speedup, 2);
  });

  it('keeps the negative example separate from the three selectable TinyMoE policies', () => {
    expect(calibrated.policy).toBe(specHybrid.id);
    expect(decodeSpeedupDisplay(calibrated.speedup)).toBe('1.04×');
    expect(calibrated.lruMs / calibrated.prefetchedMs).toBeCloseTo(calibrated.speedup, 2);
    expect(uniform.policy).toBe('st-hybrid');
    expect(uniform.policyLabel).toBe('ST-hybrid');
    expect(uniform.latencyMs).toBe(24.73);
    expect(decodeSpeedupDisplay(uniform.speedup)).toBe('1.00×');
    expect(defaultFindingValue('policy')).toBe(specHybrid.id);
    for (const { id } of [lru, stMoe, specHybrid]) {
      expect(readFindingParameter(new URLSearchParams({ policy: id }), 'policy')).toBe(id);
    }
    expect(
      readFindingParameter(new URLSearchParams({ policy: uniform.policy }), 'policy'),
    ).toBeNull();
    const caseUrl = new URL('https://example.test/work/moe-memory-wall/?view=index');
    expect(updatedFindingUrl(caseUrl, { policy: uniform.policy }).href).toBe(caseUrl.href);
  });

  it('keeps the authored case results and pinned source rows in sync', () => {
    const article = readFileSync(
      new URL('../../src/content/projects/moe-memory-wall.md', import.meta.url),
      'utf8',
    );
    expect(article).toContain(
      `${decodeSpeedupDisplay(specHybrid.speedup)} latency ratio vs. on-demand LRU (${decodeLatencyDisplay(specHybrid.totalMs)} ms vs. ${decodeLatencyDisplay(lru.totalMs)} ms/token)`,
    );
    expect(article).toContain(
      `${decodeSpeedupDisplay(calibrated.speedup)} latency ratio vs. on-demand LRU (${decodeLatencyDisplay(calibrated.prefetchedMs)} ms vs. ${decodeLatencyDisplay(calibrated.lruMs)} ms/token)`,
    );
    expect(article).toContain(
      `${decodeSpeedupDisplay(uniform.speedup)} (${decodeLatencyDisplay(uniform.latencyMs)} ms/token)`,
    );
    expect(article).toContain(`C = ${conditions.cacheExperts}`);
    expect(article).toContain(`Batch-${conditions.batch}`);
    expect(article).toContain(`simulated ${conditions.memoryGB} GB ${conditions.gpu} hardware`);
    for (const source of [resultsSource, tinyMoeProse.source, calibrated.source, uniform.source]) {
      expect(article).toContain(source);
      expect(source).toMatch(/\/blob\/[0-9a-f]{40}\/RESULTS\.md(?:#L\d+-L\d+)?$/);
    }
  });

  it('retains identical qualified values on Work, case details, résumé and social copy', () => {
    const slug = 'moe-memory-wall';
    const metadata = projectTechMeta[slug];
    const resume = resumeProjectDetails[slug];
    const social = projectSocialCards[slug];
    expect(metadata.metric).toBe('1.27× vs LRU (sim)');
    expect(metadata.heroSpecs).toContainEqual({
      label: 'Latency',
      value: '16.65 vs 21.18 ms/tok (sim)',
    });
    expect(resume.summary).toContain('At a 64-expert cache (batch 1, H100 model)');
    expect(resume.summary).toContain(
      '1.27× on TinyMoE prose and 1.04× on Mixtral-calibrated routing',
    );
    expect(resume.proof.comparison).toEqual([
      { value: '21.18 ms', label: 'On demand + LRU' },
      { value: '16.65 ms', label: 'Spec-hybrid prefetch' },
    ]);
    expect(resume.proof.limit).toBe(
      '5.0% more data moved; only 1.04× on Mixtral-calibrated routing. Simulated, not measured GPU speed.',
    );
    expect(social.result).toBe('1.27×');
    expect(social.qualifier).toBe('Simulated decode speedup');
    expect(social.detail).toBe('TinyMoE prose vs on-demand LRU');
  });
});
