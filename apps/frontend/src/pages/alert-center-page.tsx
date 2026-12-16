import { useState } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@homora/ui/button';
import { PageHeader } from '@/components/page-header';
import { UnderlineTabs } from '@/components/underline-tabs';
import {
  DeliveryHistory,
  DecisionHistory,
  GroupHistory,
  FollowUpHistory,
} from '@/features/monitoring/alerts/alert-history';
import { t } from '@/i18n';
import { IncidentHistory } from '@/features/monitoring/alerts/incident-history';
import { SilenceHistory } from '@/features/monitoring/alerts/silence-history';
import { RuleManagement } from '@/features/monitoring/alerts/rule-management';

type View =
  | 'incidents'
  | 'deliveries'
  | 'decisions'
  | 'groups'
  | 'followUps'
  | 'silences'
  | 'rules';

function HistoryView({ view }: { view: View }) {
  if (view === 'incidents') return <IncidentHistory />;
  if (view === 'silences') return <SilenceHistory />;
  if (view === 'rules') return <RuleManagement />;
  if (view === 'decisions') return <DecisionHistory />;
  if (view === 'groups')
    return (
      <>
        <p className="text-sm text-muted-foreground">{t('alertCenter.groupHint')}</p>
        <GroupHistory />
      </>
    );
  return (
    <>
      <p className="text-sm text-muted-foreground">{t('alertCenter.providerHint')}</p>
      {view === 'deliveries' ? <DeliveryHistory /> : <FollowUpHistory />}
    </>
  );
}

export function AlertCenterPage() {
  const [view, setView] = useState<View>('incidents');
  const timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <section aria-label={t('alertCenter.title')} className="flex flex-col gap-6">
      <PageHeader
        title={t('alertCenter.title')}
        description={t('alertCenter.description')}
        actions={
          <Link
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            to="/manage/settings/alerts"
          >
            {t('alertCenter.settings')}
          </Link>
        }
      />
      <UnderlineTabs<View>
        label={t('alertCenter.views')}
        active={view}
        onSelect={setView}
        items={[
          { id: 'incidents', label: t('alertCenter.incidents') },
          { id: 'deliveries', label: t('alertCenter.deliveries') },
          { id: 'decisions', label: t('alertCenter.decisions') },
          { id: 'groups', label: t('alertCenter.groups') },
          { id: 'followUps', label: t('alertCenter.followUps') },
          { id: 'silences', label: t('alertCenter.silences') },
          { id: 'rules', label: t('alertRules.tab') },
        ]}
        className="-mt-2"
      />
      <HistoryView view={view} />
      <p className="font-mono text-xs text-muted-foreground">
        {t('alertCenter.timeZone', { zone: timeZone })}
      </p>
    </section>
  );
}
