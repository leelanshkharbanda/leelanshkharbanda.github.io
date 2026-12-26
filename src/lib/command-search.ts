export type SearchKind = 'project' | 'evidence' | 'route' | 'action' | 'filter';

export interface SearchEntry {
  kind: SearchKind;
  primary: string;
  keywords: string;
}

/** Search the small, local project index. Punctuation is a word boundary, not a query requirement. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function wordScore(token: string, primary: readonly string[], keywords: readonly string[]): number {
  if (primary.includes(token)) return 12;
  if (token.length > 1 && primary.some((word) => word.startsWith(token))) return 6;
  if (keywords.includes(token)) return 4;
  if (token.length > 1 && keywords.some((word) => word.startsWith(token))) return 2;
  return 0;
}

/** Require every term; preserve index order for ties and the empty query. */
export function rankSearchEntries<T extends SearchEntry>(
  query: string,
  entries: readonly T[],
): T[] {
  const normalized = normalizeSearch(query);
  if (!query.trim()) return [...entries];
  if (!normalized) return [];
  const tokens = [...new Set(normalized.split(' '))];
  const explicitFilter = tokens.includes('filter');

  return entries
    .map((entry, order) => {
      const primary = normalizeSearch(entry.primary);
      const primaryWords = primary.split(' ');
      const keywords = normalizeSearch(entry.keywords).split(' ');
      const scores = tokens.map((token) => wordScore(token, primaryWords, keywords));
      if (scores.includes(0)) return null;

      const isDestination =
        entry.kind === 'project' || entry.kind === 'evidence' || entry.kind === 'route';
      const phrase = (' ' + primary + ' ').includes(' ' + normalized + ' ');
      const score =
        scores.reduce((sum, points) => sum + points, 0) +
        (primary === normalized ? 50 : phrase ? 20 : 0) +
        (isDestination ? 15 : 0) +
        (entry.kind === 'filter' && !explicitFilter ? -40 : 0);
      return { entry, score, order };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ entry }) => entry);
}
