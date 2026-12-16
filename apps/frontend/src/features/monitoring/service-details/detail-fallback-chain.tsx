import { ArrowRight } from 'lucide-react';
import { dependencies, probes } from '@homora/contracts';
import type { Service } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import type { ServiceDetailView } from './service-detail-model';

type ChainTone = 'ok' | 'down' | 'warn' | 'unknown';

type ChainNode = {
  id: string;
  name: string;
  role: string;
  tone: ChainTone;
  current?: boolean;
  onOpen?: () => void;
};

const DOT_CLASS: Record<ChainTone, string> = {
  ok: 'bg-success',
  down: 'bg-destructive',
  warn: 'bg-warning',
  unknown: 'bg-muted-foreground/50',
};

function toneOf(status: ServiceDetailView['status'], blocked?: boolean): ChainTone {
  if (blocked) return 'warn';
  if (!status || status.status === 'unknown') return 'unknown';
  if (status.status === 'unavailable') return 'down';
  return 'ok';
}

function NodePill({ node }: { node: ChainNode }) {
  const inner = (
    <span className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden="true"
        className={cn('size-2 shrink-0 rounded-full', DOT_CLASS[node.tone])}
      />
      <span className="flex min-w-0 flex-col text-left">
        <span className="truncate text-xs font-medium text-foreground">{node.name}</span>
        <span className="text-[11px] text-muted-foreground">{node.role}</span>
      </span>
      {node.tone === 'down' && !node.current && (
        <Badge variant="destructive" className="ml-1 shrink-0 text-[10px]">
          {t('detail.chain.failing')}
        </Badge>
      )}
    </span>
  );
  const boxClass = cn(
    'inline-flex max-w-full items-center rounded-md border px-2.5 py-1.5',
    node.tone === 'down' && !node.current && 'border-destructive/50 bg-destructive/10',
    node.current && 'border-primary/40 bg-primary/8',
    !node.current && node.tone !== 'down' && 'bg-card',
  );
  if (node.onOpen) {
    return (
      <Button
        type="button"
        variant="ghost"
        onClick={node.onOpen}
        className={cn(boxClass, 'h-auto font-normal hover:bg-accent')}
      >
        {inner}
      </Button>
    );
  }
  return <div className={boxClass}>{inner}</div>;
}

/** Visual fallback/dependency chain showing connectivity references and upstream services. */
export function DetailFallbackChain({
  screen,
  services,
}: {
  screen: ServiceDetailView;
  services: Service[];
}) {
  const depsQuery = useApiQuery(dependencies.list);
  const probesQuery = useApiQuery(probes.list);
  const { id, service, statuses, blockedIds, overview, navigate } = screen;

  const references = (probesQuery.data ?? []).filter((probe) => probe.connectivityReference);
  const upstreamIds = (depsQuery.data ?? [])
    .filter((edge) => edge.serviceId === id)
    .map((edge) => edge.dependsOnId);
  const upstreamServices = upstreamIds
    .map((depId) => services.find((item) => item.id === depId))
    .filter((item): item is Service => Boolean(item));
  const paused = Boolean(overview?.measurement);

  if (references.length === 0 && upstreamServices.length === 0 && !paused) return null;

  const nodes: ChainNode[] = [
    ...references.map((probe) => ({
      id: `ref:${probe.id}`,
      name: probe.name,
      role: t('detail.chain.reference'),
      tone: toneOf(statuses[probe.id], blockedIds.has(probe.id)),
      onOpen: () => navigate('/probes'),
    })),
    ...upstreamServices.map((dep) => ({
      id: `dep:${dep.id}`,
      name: dep.name,
      role: t('detail.chain.dependency'),
      tone: toneOf(statuses[dep.id], blockedIds.has(dep.id)),
      onOpen: () => navigate(`/services/${dep.id}`),
    })),
    {
      id: `self:${service.id}`,
      name: service.name,
      role: t('detail.chain.current'),
      tone: toneOf(statuses[service.id], blockedIds.has(service.id)),
      current: true,
    },
  ];

  return (
    <section
      aria-labelledby="detail-chain-title"
      data-homora="fallback-chain"
      className="flex flex-col gap-2.5 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="detail-chain-title" className="text-sm font-semibold">
            {t('detail.chain.title')}
          </h2>
          <p className="text-xs text-muted-foreground">{t('detail.chain.hint')}</p>
        </div>
        {paused && (
          <Badge variant="outline" className="border-warning/50 bg-warning/10 text-warning">
            {t('detail.chain.measurementPaused')}
          </Badge>
        )}
      </div>
      <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        {nodes.map((node, index) => (
          <li key={node.id} className="flex items-center gap-2">
            {index > 0 && (
              <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <NodePill node={node} />
          </li>
        ))}
      </ol>
    </section>
  );
}
