import { AI_DESTINATIONS, useAiSearchPreferences } from '@/hooks/use-ai-search-preferences';
import { useWebSearchPreferences } from '@/hooks/use-web-search-preferences';
import { buildSearchUrl, parseBang } from '@/lib/web-search';
import { t } from '@/i18n/index';
import type { WebDestination } from './palette-web-items';

/** Where the free text can be taken outside: only it, never a `status:` or `group:` prefix. */
export function useWebQuery(text: string) {
  const webSearch = useWebSearchPreferences();
  const ai = useAiSearchPreferences();
  const bang = webSearch.enabled ? parseBang(text) : null;
  const searchUrl = bang
    ? buildSearchUrl(bang.template, bang.text)
    : webSearch.template
      ? buildSearchUrl(webSearch.template, text)
      : null;
  const engineNames = {
    custom: t('settings.ui.webSearchCustom'),
    duckduckgo: 'DuckDuckGo',
    google: 'Google',
    brave: 'Brave',
    bing: 'Bing',
  };
  const aiDestinations: WebDestination[] =
    ai.enabled && text
      ? [...AI_DESTINATIONS]
          .sort((a, b) => Number(b.id === ai.destination) - Number(a.id === ai.destination))
          .flatMap((item) => {
            const url = buildSearchUrl(item.template, text);
            return url ? [{ id: item.id, label: item.label, url }] : [];
          })
      : [];
  return {
    searchUrl,
    searchText: bang ? bang.text : text,
    searchEngine: bang?.label ?? engineNames[webSearch.engine],
    aiDestinations,
  };
}
