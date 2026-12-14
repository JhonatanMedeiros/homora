import type { Service, UptimeRange } from '@homora/shared';
import { Table, TableBody } from '@homora/ui/table';
import { rangeLabel } from '@/features/monitoring/uptime-format';
import { compareText, t } from '@/i18n';
import { ColumnMenu } from './column-menu';
import { ServiceTableHead } from './service-table-head';
import { ServiceTableRow } from './service-table-row';
import { nextSort, sortRows, type Column } from './table-model';
import { tableRow, type TableSources } from './table-rows';
import { useTablePreferences } from './use-table-preferences';

/** Every service shown, in one flat table that can be sorted and arranged. */
export function ServiceTable({
  services,
  sources,
  uptimeRange,
  stale,
  onDetails,
}: {
  /** In the order of groups and cards, which is the table's order until a column is sorted. */
  services: Service[];
  sources: TableSources;
  uptimeRange: UptimeRange;
  /** The last refresh of states failed, so the values are the last known ones. */
  stale: boolean;
  onDetails: (service: Service) => void;
}) {
  const { preferences, update, reset } = useTablePreferences();
  const { order, hidden, sort } = preferences;
  const columns = order.filter((column) => !hidden.includes(column));
  const rows = sortRows(
    services.map((service) => tableRow(service, sources)),
    sort,
    compareText,
  );
  const columnName = (column: Column) =>
    t(`table.column.${column}`, { range: rangeLabel(uptimeRange) });

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ColumnMenu
        preferences={preferences}
        columnName={columnName}
        onChange={update}
        onReset={reset}
      />
      <div className="min-w-0 rounded-lg border bg-card">
        <Table data-homora="service-table" aria-label={t('table.label')}>
          <ServiceTableHead
            columns={['name', 'state', ...columns]}
            columnName={columnName}
            sort={sort}
            onSort={(column) => update({ ...preferences, sort: nextSort(sort, column) })}
          />
          <TableBody>
            {rows.map((row) => (
              <ServiceTableRow
                key={row.id}
                row={row}
                columns={columns}
                stale={stale}
                onDetails={() => onDetails(row.service)}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
