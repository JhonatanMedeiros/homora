import { useState } from 'react';
import { knowledgeInsights } from '@homora/contracts';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { InsightFigures } from './insight-figures';
import { InsightFilterFields, type InsightFilters } from './insight-filters';
import { QueryState } from '../query-state';

export function InsightsView() {
  const [filters, setFilters] = useState<InsightFilters>({ days: 30 });
  const query = useApiQuery(knowledgeInsights.summary, { query: filters });
  return (
    <>
      <InsightFilterFields filters={filters} onChange={setFilters} />
      <p className="text-sm text-muted-foreground">{t('knowledge.insights.windowHint')}</p>
      <QueryState query={query} />
      {query.data && <InsightFigures data={query.data} monitorId={filters.monitorId} />}
    </>
  );
}
