import { Link } from 'react-router';
import { Disclosure } from '@homora/ui/disclosure';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { t } from '@/i18n';
import { devicePath } from '../devices/index';
import { clientName, qualityOf, type Heard } from './signal-scale';

/** The same clients in words, the weakest first. */
export function SignalValues({ clients }: { clients: readonly Heard[] }) {
  return (
    <Disclosure label={t('netdash.signal.table')}>
      <div className="max-h-64 overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('netdash.signal.name')}</TableHead>
              <TableHead>{t('netdash.signal.dbm')}</TableHead>
              <TableHead>{t('netdash.signal.quality')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...clients]
              .sort((a, b) => a.signalDbm - b.signalDbm)
              .map((client) => (
                <TableRow key={client.id}>
                  <TableCell className="w-full max-w-0">
                    {client.device ? (
                      <Link
                        to={devicePath(client.device.uid)}
                        className="flex min-h-8 items-center rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:min-h-11"
                      >
                        <span className="truncate">{clientName(client)}</span>
                      </Link>
                    ) : (
                      <span className="block truncate">{clientName(client)}</span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono tabular-nums">{client.signalDbm} dBm</TableCell>
                  <TableCell>{t(`netdash.signal.${qualityOf(client.signalDbm)}`)}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
    </Disclosure>
  );
}
