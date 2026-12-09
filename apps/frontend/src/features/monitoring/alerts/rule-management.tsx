import { alertRouting, notifications } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';
import { RuleManagementContent } from './rule-management-content';
import { useSilenceReferences } from './use-silence-references';

export function RuleManagement() {
  const rules = useApiQuery(alertRouting.list);
  const channels = useApiQuery(notifications.channels);
  const references = useSilenceReferences();
  const failed = rules.isError || channels.isError || references.failed;
  const loading =
    rules.isPending || channels.isPending || (!references.ready && !references.failed);
  if (failed)
    return (
      <div role="alert">
        {t('alertRules.loadError')}{' '}
        <Button
          variant="outline"
          onClick={() => {
            void rules.refetch();
            void channels.refetch();
            references.retry();
          }}
        >
          {t('alertCenter.retry')}
        </Button>
      </div>
    );
  if (loading || !rules.data || !channels.data)
    return <SectionSkeleton label={t('alertCenter.loading')} />;
  return (
    <RuleManagementContent
      rules={rules.data}
      channels={channels.data}
      monitors={references.monitors}
      groups={references.groups}
      onRefresh={() => void rules.refetch()}
      refreshing={rules.isFetching}
    />
  );
}
