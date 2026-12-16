import { X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { FormError } from '@/components/form-error';
import { StaleStatusAlert } from '@/features/catalog/stale-status-alert';
import { HealthPill } from '@/features/workspace/health/index';
import { ServiceOptionsSheet } from '@/features/workspace/service-options-sheet';
import { OrganizeToggle } from '@/features/workspace/service-view-toolbar';
import { ServicesArrangements } from './services-arrangements';
import {
  ServicesCategoryFilter,
  ServicesHeader,
  ServicesNotices,
  ServicesTagFilter,
} from './services-sections';
import type { ServicesScreen } from './use-services-screen';

/** Everything above the groups: title, health, notices, filters and the way to arrange. */
export function ServicesTop({ screen }: { screen: ServicesScreen }) {
  const { data, navigate, services, countsWithProbes, probeStatusItems, toolbar } = screen;
  const { mobile, organizing, hostView, statusFilter, setStatusFilter } = screen;
  const { sources, health, impacts, uptimeRange, details, acknowledge, groupError } = screen;
  const categoryFilter = <ServicesCategoryFilter screen={screen} />;
  return (
    <>
      <ServicesHeader screen={screen} />
      <HealthPill
        data={data}
        sources={sources}
        health={health}
        impacts={impacts}
        range={uptimeRange}
        onService={details.open}
        onProbes={() => navigate('/manage/probes')}
        onConnections={() => navigate('/manage/integrations')}
        onAcknowledge={(members, minutes) => void acknowledge(members, minutes)}
      />
      <StaleStatusAlert data={data} />
      <FormError>{groupError}</FormError>
      <ServicesNotices screen={screen} />

      <ServicesTagFilter screen={screen} />
      {!organizing && mobile && services.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">{categoryFilter}</div>
          <ServiceOptionsSheet
            toolbar={toolbar}
            status={
              hostView
                ? undefined
                : {
                    selected: statusFilter,
                    counts: countsWithProbes,
                    onSelect: setStatusFilter,
                    probes: probeStatusItems.length,
                  }
            }
          />
        </div>
      )}
      {!organizing && mobile && services.length === 0 && (
        <OrganizeToggle organizing={organizing} onToggle={toolbar.onToggleOrganizing} />
      )}
      {!(mobile && !organizing) && categoryFilter}
      {mobile && !organizing && !hostView && statusFilter !== 'all' && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => setStatusFilter('all')}
        >
          {t(`filter.status.${statusFilter}`)}
          <span className="sr-only">{t('homeview.clearState')}</span>
          <X />
        </Button>
      )}
      <ServicesArrangements screen={screen} />
    </>
  );
}
