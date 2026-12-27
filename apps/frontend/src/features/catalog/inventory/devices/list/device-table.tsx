import type { NetworkDevicePage } from '@homora/contracts';
import { Table, TableBody, TableCaption, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n';
import { Pager } from '../../pager';
import { TrafficKey } from '../../traffic-key';
import { DeviceRow, WIDE } from './device-row';

export function DeviceTable({
  data,
  onPage,
}: {
  data: NetworkDevicePage;
  onPage: (page: number) => void;
}) {
  if (data.registered === 0)
    return <EmptyNote>{`${t('netdev.empty')}. ${t('netdev.emptyHint')}`}</EmptyNote>;
  return (
    <>
      {data.total === 0 ? (
        <p role="status">{t('netdev.noMatch')}</p>
      ) : (
        <div className="min-w-0 rounded-xl border bg-card px-1">
          {data.items.some((device) => device.usage) ? (
            <div className="px-2 pt-2">
              <TrafficKey />
            </div>
          ) : null}
          <Table>
            <TableCaption className="sr-only">{t('netdev.list')}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{t('netdev.col.device')}</TableHead>
                <TableHead className={WIDE}>{t('netdev.col.where')}</TableHead>
                <TableHead className={WIDE}>{t('netdev.col.signal')}</TableHead>
                {/* Wraps on a phone, so that the name keeps the width. */}
                <TableHead className="max-md:whitespace-normal">{t('netdev.col.rate')}</TableHead>
                <TableHead className={WIDE}>{t('netdev.col.hour')}</TableHead>
                <TableHead>{t('netdev.col.day')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((device) => (
                <DeviceRow key={device.uid} device={device} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={onPage} />
      {data.total === 0 ? null : (
        <p className="text-xs text-muted-foreground">{t('netdev.tableNote')}</p>
      )}
    </>
  );
}
