import type { MessageKey } from '@/i18n/index';
import { parseQuery, score, type ParsedQuery, type PaletteSort } from './palette-search';

export const serviceOf = (value: string) => /^(?:service|recent)-(\d+)$/.exec(value)?.[1];
export const commandOf = (value: string) => /^(?:recent-)?cmd-(.+)$/.exec(value)?.[1];

/** What `score` gives letters found apart. */
const SCATTERED = 0.1;

/** How well a row answers the query. The prefix of its value says what kind of row it is. */
export function rank(value: string, text: string, keywords: string[] = []): number {
  if (commandOf(value)) {
    // Only as written: with this many commands, scattered letters match most of them.
    const [label, synonym] = [score(keywords[0] ?? '', text), score(keywords[1] ?? '', text)];
    if (label > SCATTERED) return label;
    return synonym > SCATTERED ? synonym * 0.9 : 0;
  }
  // The server already matched these, maybe on a field that is not on screen.
  if (value.startsWith('ent-')) return score(keywords[0] ?? '', text) || 0.05;
  if (value.startsWith('act-') || value.startsWith('group-')) return score(keywords[0] ?? '', text);
  // An extra address ranks exactly like its service when the service matches (so it stays right
  // under it, DOM order breaking the tie), and by its own text otherwise.
  if (value.startsWith('extra-'))
    return (
      score(`service-${/^extra-(\d+)-/.exec(value)?.[1] ?? ''} ${keywords[0] ?? ''}`, text) ||
      score(keywords[1] ?? '', text)
    );
  return score(`${value} ${keywords.join(' ')}`, text);
}

/** Prefixes are removed before ranking. With a custom sort every match ties, so the DOM order wins. */
export const paletteFilter =
  (sort: PaletteSort) => (value: string, query: string, keywords?: string[]) => {
    const found = rank(value, parseQuery(query).text, keywords);
    return sort === 'relevance' || !found ? found : 1;
  };

/** What the list says when no row answers. */
export function emptyMessage(parsed: ParsedQuery, searching: boolean): MessageKey {
  if (searching) return 'palette.searching';
  // `@` alone has asked for nothing yet.
  if (parsed.mode === 'inventory' && parsed.text.length < 2) return 'palette.typeInventory';
  return 'palette.empty';
}
