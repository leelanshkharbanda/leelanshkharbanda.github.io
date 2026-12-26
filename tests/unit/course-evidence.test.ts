import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  cmosEvidence,
  delayDisplay,
  fsmEvidence,
  encodingReductionPercent,
  speakerEvidence,
  eerDisplay,
  zeroDbEer,
  noiseSweepDescription,
} from '../../src/data/course-evidence';
import { projectTechMeta } from '../../src/data/project-meta';
import { projectSocialCards } from '../../src/data/project-social';
import { resumeProjectDetails } from '../../src/data/resume-evidence';

// Authored narrative is intentionally not generated from the numbers: test the
// facts it actually states rather than freezing an essay or DOM snapshot.
function article(slug: string) {
  return readFileSync(new URL(`../../src/content/projects/${slug}.md`, import.meta.url), 'utf8');
}

describe('course evidence contracts', () => {
  it('preserves the inverter and XOR observations and their shared simulation condition in the narrative', () => {
    const prose = article('cmos-standard-cells');
    const { inverter, xor, voltageV, temperatureC } = cmosEvidence;
    for (const value of [inverter.beforePs, inverter.afterPs, xor.worstPs]) {
      expect(prose).toContain(`${delayDisplay(value)} ps`);
    }
    expect(prose).toContain(`${inverter.targetPs} ps target`);
    expect(prose).toContain(`${xor.targetPs} ps target`);
    expect(prose).toContain(`${voltageV} V and ${temperatureC} °C`);
    expect(prose).toMatch(new RegExp(`${cmosEvidence.corner} process corner`, 'i'));
    // Current figure uses the two design targets as separate axis bounds. A
    // changed reported result above either target needs a revised chart and prose.
    expect(Math.max(inverter.beforePs, inverter.afterPs)).toBeLessThanOrEqual(inverter.targetPs);
    expect(xor.worstPs).toBeLessThanOrEqual(xor.targetPs);
    expect(prose).toMatch(/not measurements of fabricated silicon/i);
  });

  it('gives condensed inverter results an explicit simulation qualification', () => {
    const slug = 'cmos-standard-cells';
    const value = `${delayDisplay(cmosEvidence.inverter.afterPs)} ps`;
    expect(projectTechMeta[slug].metric).toContain(value);
    expect(projectTechMeta[slug].metric).toMatch(/\bsim(?:ulation)?\b/i);
    expect(projectSocialCards[slug].result).toBe(value);
    expect(projectSocialCards[slug].qualifier).toMatch(/simulation/i);
    expect(resumeProjectDetails[slug].summary).toContain(value);
    expect(resumeProjectDetails[slug].summary).toMatch(/simulation/i);
  });

  it('describes a reduction in generic cells, not physical PPA', () => {
    const slug = 'fsm-encoding';
    const prose = article(slug);
    const { gray, oneHot, combinations } = fsmEvidence;
    expect(prose).toContain(`${encodingReductionPercent}% fewer generic cells`);
    expect(prose).toContain(`${combinations} state/input combinations`);
    expect(prose).toMatch(/generic cell counts are not placed-and-routed area/i);
    expect(projectTechMeta[slug].metric).toContain(
      `${gray.cells} vs ${oneHot.cells} generic cells`,
    );
    expect(projectSocialCards[slug].qualifier).toMatch(/generic Yosys synthesis/i);
    expect(resumeProjectDetails[slug].proof.limit).toMatch(/do not establish physical area/i);
  });

  it('holds the raw and normalized clean scores apart and identifies every actual noisy condition', () => {
    const slug = 'speaker-verification';
    const prose = article(slug);
    const { cleanEer, normalizedCleanEer, noise, trials } = speakerEvidence;
    expect(prose).toContain(`${trials.toLocaleString('en-US')} verification trials`);
    expect(prose).toContain(`raw equal error rate (EER) was ${eerDisplay(cleanEer)}`);
    expect(prose).toContain(`score normalization reduced it to ${eerDisplay(normalizedCleanEer)}`);
    expect(prose).toContain(`${eerDisplay(zeroDbEer)} at 0 dB`);
    expect(prose).toMatch(/noise only to the probe utterances/i);
    expect(noise.map(({ snr }) => snr)).toEqual([30, 20, 15, 10, 5, 0]);
    for (const { snr, eer } of noise) {
      expect(noiseSweepDescription).toContain(`${snr} dB, ${eerDisplay(eer)}`);
    }
    expect(noiseSweepDescription).toContain(`Clean control, ${eerDisplay(cleanEer)}`);
    expect(projectSocialCards[slug].qualifier).toMatch(/raw development EER/i);
    expect(resumeProjectDetails[slug].proof.limit).toMatch(/not accuracy/i);
  });
});
