import { TableCell, TableRow } from '@homora/ui/table';
import { StatusLight } from '@/components/status-light';
import { formatPct } from '@/features/monitoring/uptime-format';
import { formatDateTime, t } from '@/i18n';
import { ServiceCardIcon } from '../service-card-common';
import { CompactActions } from '../service-card-compact-actions';
import { ServiceLink } from '../service-link';
import type { OptionalColumn } from './table-model';
import type { TableRowData } from './table-rows';

const missing = () => (
  <>
    <span aria-hidden="true">—</span>
    <span className="sr-only">{t('table.noData')}</span>
  </>
);

const cells: Record<OptionalColumn, (row: TableRowData) => React.ReactNode> = {
  group: (row) => row.group,
  latency: (row) => (row.latency === null ? missing() : `${Math.round(row.latency)} ms`),
  uptime: (row) => (row.uptime === null ? missing() : formatPct(row.uptime)),
  lastCheck: (row) => (row.lastCheck === null ? missing() : formatDateTime(row.lastCheck)),
};

export function ServiceTableRow({
  row,
  columns,
  stale,
  onDetails,
}: {
  row: TableRowData;
  columns: OptionalColumn[];
  stale: boolean;
  onDetails?: () => void;
}) {
  const { service, view } = row;
  return (
    <TableRow
      id={`service-${service.id}`}
      className="scroll-mt-24 data-[highlight=true]:bg-primary/15"
    >
      {/* The name stays in place while the other columns scroll, so a row keeps its identity. */}
      <th scope="row" className="sticky left-0 z-10 bg-card p-2 text-left font-medium">
        <span className="flex w-48 items-center gap-2 sm:w-64">
          <ServiceCardIcon
            service={service}
            available={view.state === 'available' && !view.blocked}
            className="size-8 text-sm"
          />
          <span className="relative flex min-w-0 flex-1 items-center self-stretch pointer-coarse:min-h-11">
            <ServiceLink
              service={service}
              className="line-clamp-2 leading-tight break-words after:absolute after:inset-0 after:content-['']"
            />
          </span>
          <CompactActions service={service} onDetails={onDetails} />
        </span>
      </th>
      <TableCell>
        <span className="flex flex-col gap-1">
          <StatusLight
            state={view.state}
            blocked={view.blocked}
            label={view.label}
            className="text-xs"
          />
          {stale && <span className="text-xs text-muted-foreground">{t('layout.stale')}</span>}
        </span>
      </TableCell>
      {columns.map((column) => (
        <TableCell key={column} className="text-muted-foreground tabular-nums">
          {cells[column](row)}
        </TableCell>
      ))}
    </TableRow>
  );
}
