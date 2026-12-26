import { describe, expect, it } from 'vitest';
import { normalizeSearch, rankSearchEntries, type SearchEntry } from '../../src/lib/command-search';
import { fftResumeEvidence, projectSearchConcepts } from '../../src/data/project-search';

const documents: (SearchEntry & { id: string })[] = [
  {
    id: 'filter-vlsi',
    kind: 'filter',
    primary: 'filter vlsi / arch',
    keywords: 'filter vlsi arch architecture pmu',
  },
  {
    id: 'hpc',
    kind: 'project',
    primary: 'HPC-Boost v2',
    keywords: projectSearchConcepts['hpc-boost']!,
  },
  {
    id: 'fsm',
    kind: 'project',
    primary: 'Verilog FSM: Encoding and Synthesis',
    keywords: projectSearchConcepts['fsm-encoding']!,
  },
  {
    id: 'modulation',
    kind: 'project',
    primary: 'Modulation Studio',
    keywords: projectSearchConcepts['modulation-studio']!,
  },
  {
    id: 'fft',
    kind: 'evidence',
    primary: fftResumeEvidence.title,
    keywords: fftResumeEvidence.keywords,
  },
  { id: 'resume', kind: 'route', primary: 'Résumé', keywords: 'open resume cv pdf print' },
];

describe('deterministic project/command search', () => {
  it('normalizes punctuation, accents, and whitespace', () => {
    expect(normalizeSearch('   GRAY / one-hot   Résumé   ')).toBe('gray one hot resume');
    expect(rankSearchEntries('gray one-hot', documents)[0]?.id).toBe('fsm');
    expect(rankSearchEntries('résumé', documents)[0]?.id).toBe('resume');
  });

  it('requires all terms and returns nothing for genuinely unsupported concepts', () => {
    expect(rankSearchEntries('VLSI Design Flow', documents)[0]?.id).toBe('fsm');
    expect(rankSearchEntries('gray quantum', documents)).toEqual([]);
    expect(rankSearchEntries('!!!', documents)).toEqual([]);
    expect(rankSearchEntries(' ', documents)).toEqual(documents);
  });

  it('ranks a named technique destination over vague filters unless explicitly requested', () => {
    expect(rankSearchEntries('PMU', documents).map(({ id }) => id)).toEqual(['hpc', 'filter-vlsi']);
    expect(rankSearchEntries('filter vlsi', documents)[0]?.id).toBe('filter-vlsi');
  });

  it('ranks real named FFT evidence above incidental stack use', () => {
    expect(rankSearchEntries('FFT', documents).map(({ id }) => id)).toEqual(['fft', 'modulation']);
    expect(fftResumeEvidence.target).toBe('/resume/#resume-project-fft-ifft');
  });
});
