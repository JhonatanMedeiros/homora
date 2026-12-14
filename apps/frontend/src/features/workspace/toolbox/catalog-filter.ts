export type CatalogText = {
  id: string;
  category: string;
  title: string;
  description: string;
  keywords: string;
};

/** Every word must appear in the localized title, description or aliases. */
export function filterCatalog<T extends CatalogText>(
  tools: readonly T[],
  query: string,
  category: string,
): T[] {
  const words = query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  return tools.filter((tool) => {
    if (category !== 'all' && tool.category !== category) return false;
    if (words.length === 0) return true;
    const haystack = `${tool.title}\n${tool.description}\n${tool.keywords}`.toLocaleLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
