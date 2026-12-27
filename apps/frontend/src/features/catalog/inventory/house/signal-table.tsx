/** The estimate by room in words, with what devices there report beside it. */
import { Fragment } from 'react';
import type { HouseContext, HouseFloor } from '@homora/contracts';
import type { RoomEstimate } from '@homora/shared';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';
import { formatDateTime, t } from '@/i18n';
import { qualityOf } from '../dashboard/index';
import { bandName } from '../devices/index';
import { Section } from '../section';

function Readings({ readings }: { readings: HouseContext['measured'] }) {
  return (
    <ul className="m-0 list-none p-0">
      {readings.map((reading) => {
        const values = {
          name: reading.name,
          dbm: reading.signalDbm,
          time: formatDateTime(reading.observedAt),
        };
        return (
          <li key={`${reading.deviceUid}-${reading.observedAt}`}>
            {reading.band
              ? t('house.signal.reading', { ...values, band: bandName(reading.band) })
              : t('house.signal.readingNoBand', values)}
          </li>
        );
      })}
    </ul>
  );
}

export function SignalTable({
  floor,
  estimates,
  measured,
}: {
  floor: HouseFloor;
  estimates: ReadonlyMap<string, RoomEstimate>;
  measured: HouseContext['measured'];
}) {
  const readings = (locationUid: string | null) =>
    measured.filter((item) => item.locationUid === locationUid);
  // Without a measurement anywhere on the floor there is no column of empty cells.
  const anyMeasured = floor.rooms.some((room) => readings(room.locationUid).length > 0);
  return (
    <Section title={t('house.signal.table')}>
      <Table aria-label={t('house.signal.table')}>
        <TableHeader>
          <TableRow>
            <TableHead>{t('house.signal.room')}</TableHead>
            <TableHead>{t('house.signal.average')}</TableHead>
            <TableHead>{t('house.signal.quality')}</TableHead>
            {anyMeasured ? (
              <TableHead className="max-sm:hidden">{t('house.signal.measured')}</TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {floor.rooms.map((room) => {
            const estimate = estimates.get(room.id);
            const average = estimate ? Math.round(estimate.average) : null;
            return (
              <Fragment key={room.id}>
                <TableRow>
                  <TableHead scope="row" className="max-w-40 truncate font-medium">
                    {room.name}
                  </TableHead>
                  <TableCell className="font-mono whitespace-nowrap tabular-nums">
                    {average === null ? '—' : t('house.signal.dbm', { dbm: average })}
                  </TableCell>
                  <TableCell>
                    {average === null ? (
                      <span className="text-muted-foreground">{t('house.signal.none')}</span>
                    ) : (
                      t(`netwifi.${qualityOf(average)}`)
                    )}
                  </TableCell>
                  {anyMeasured ? (
                    <TableCell className="max-sm:hidden">
                      <Readings readings={readings(room.locationUid)} />
                    </TableCell>
                  ) : null}
                </TableRow>
                {readings(room.locationUid).length > 0 ? (
                  <TableRow className="sm:hidden">
                    <TableCell colSpan={3} className="whitespace-normal">
                      <span className="text-muted-foreground">{t('house.signal.measured')}</span>
                      <Readings readings={readings(room.locationUid)} />
                    </TableCell>
                  </TableRow>
                ) : null}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </Section>
  );
}
