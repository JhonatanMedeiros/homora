import { useState, type ReactNode } from 'react';
import type { Probe } from '@homora/shared';
import { toast } from 'sonner';
import { SectionSkeleton } from '@/components/skeletons';
import { MonitorIncidentsDialog } from '@/features/monitoring/incidents/index';
import { ProbeDialog } from '@/features/monitoring/probes/index';
import type { ProbeDraft } from '@/features/monitoring/probes/index';
import {
  AddProbeButton,
  DeleteProbeDialog,
  ProbesEmpty,
  ProbesHeader,
} from '@/features/monitoring/probes/index';
import { ProbeLatencyStrip, ProbeList } from '@/features/monitoring/probes/index';
import { useProbes } from '@/features/monitoring/probes/index';
import { useUptime } from '@/features/monitoring/uptime/index';
import { focusLinkedRow, useLinkedItem } from '@/hooks/use-linked-item';
import { t } from '@/i18n';

/** Manage › Probes: what Homora checks without a card in Services. */
export function ProbesPage({ related }: { related?: (probeId: number) => ReactNode }) {
  const { probes, statuses, failed, save, remove } = useProbes();
  const uptime = useUptime('24h');
  const [draft, setDraft] = useState<ProbeDraft | null>(null);
  const [deleting, setDeleting] = useState<Probe | null>(null);
  const [incidentsOf, setIncidentsOf] = useState<Probe | null>(null);

  useLinkedItem(probes !== null, (id) => focusLinkedRow(`[data-probe="${id}"]`));

  async function confirmDelete() {
    if (!deleting) return;
    const ok = await remove(deleting.id);
    setDeleting(null);
    if (ok) toast.success(t('probes.deleted'));
    else toast.error(t('probes.deleteFailed'));
  }

  const add = (
    <AddProbeButton onAdd={() => setDraft({ name: '', address: '', checkType: 'ping' })} />
  );

  return (
    <section aria-label={t('probes.title')} className="flex flex-col gap-6">
      <ProbesHeader
        actions={probes && probes.length > 0 ? add : undefined}
        failed={failed}
        statuses={statuses}
        probes={probes}
        onChooseReference={() => {
          const target = probes?.find((probe) => probe.agent === null);
          setDraft(target ?? { name: '', address: '', checkType: 'ping' });
        }}
      />
      {probes === null ? (
        !failed && <SectionSkeleton label={t('common.loading')} />
      ) : probes.length === 0 ? (
        <ProbesEmpty add={add} onTemplate={setDraft} />
      ) : (
        <>
          <ProbeLatencyStrip probes={probes} statuses={statuses} />
          <ProbeList
            related={related}
            probes={probes}
            statuses={statuses}
            uptime={uptime}
            onIncidents={setIncidentsOf}
            onEdit={setDraft}
            onDelete={setDeleting}
          />
        </>
      )}
      <MonitorIncidentsDialog monitor={incidentsOf} onClose={() => setIncidentsOf(null)} />
      <ProbeDialog draft={draft} onOpenChange={(open) => !open && setDraft(null)} onSave={save} />
      <DeleteProbeDialog
        probe={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}
