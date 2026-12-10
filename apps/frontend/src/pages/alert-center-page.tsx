import { useState } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@homora/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { PageHeader } from '@/components/page-header';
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
  return (
    <section aria-label={t('alertCenter.title')} className="flex flex-col gap-6">
      <PageHeader
        title={t('alertCenter.title')}
        description={t('alertCenter.description')}
        actions={
          <Link className={buttonVariants({ variant: 'outline' })} to="/manage/settings/alerts">
            {t('alertCenter.settings')}
          </Link>
        }
      />
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        value={view}
        aria-label={t('alertCenter.views')}
        className="max-w-full flex-wrap"
        onValueChange={(value) => {
          if (
            value === 'incidents' ||
            value === 'deliveries' ||
            value === 'decisions' ||
            value === 'groups' ||
            value === 'followUps' ||
            value === 'silences' ||
            value === 'rules'
          )
            setView(value);
        }}
      >
        <ToggleGroupItem value="incidents">{t('alertCenter.incidents')}</ToggleGroupItem>
        <ToggleGroupItem value="deliveries">{t('alertCenter.deliveries')}</ToggleGroupItem>
        <ToggleGroupItem value="decisions">{t('alertCenter.decisions')}</ToggleGroupItem>
        <ToggleGroupItem value="groups">{t('alertCenter.groups')}</ToggleGroupItem>
        <ToggleGroupItem value="followUps">{t('alertCenter.followUps')}</ToggleGroupItem>
        <ToggleGroupItem value="silences">{t('alertCenter.silences')}</ToggleGroupItem>
        <ToggleGroupItem value="rules">{t('alertRules.tab')}</ToggleGroupItem>
      </ToggleGroup>
      <p className="text-sm text-muted-foreground">
        {t('alertCenter.timeZone', { zone: new Intl.DateTimeFormat().resolvedOptions().timeZone })}
      </p>
      <HistoryView view={view} />
    </section>
  );
}
