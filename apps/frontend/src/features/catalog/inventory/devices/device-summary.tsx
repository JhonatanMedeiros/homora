import { Alert, AlertDescription, AlertTitle } from '@homora/ui/alert';
import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import type { NetworkDeviceDetail } from '@homora/contracts';
import { CopyButton } from '@/components/copy-button';
import { t } from '@/i18n';
import { TOUCH_LINK } from '../link-class';
import { assetPath } from '../paths';
import { Details, Section } from '../section';
import { linkName, lastSeenText } from './device-text';

export function DeviceConflicts({ device }: { device: NetworkDeviceDetail }) {
  if (device.conflicts.length === 0) return null;
  return (
    <Alert>
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>{t('netdev.conflicts')}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc pl-5">
          {device.conflicts.map((code) => (
            <li key={code}>{t(`netdev.conflict.${code}`)}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

/** One line per address, saying everyone who gave it. */
function Macs({ device }: { device: NetworkDeviceDetail }) {
  if (device.macs.length === 0) return null;
  const macs = [...new Set(device.macs.map((item) => item.mac))].map((mac) => {
    const entries = device.macs.filter((item) => item.mac === mac);
    return [
      mac,
      [
        ...entries.map((item) => t(`netdev.${item.origin}`)),
        entries.some((item) => item.randomized) ? t('netdev.randomized') : '',
      ]
        .filter(Boolean)
        .join(' · '),
    ] as const;
  });
  return (
    <ul className="flex flex-col gap-1">
      {macs.map(([mac, facts]) => (
        <li key={mac} className="break-words">
          <span className="font-mono">{mac}</span>{' '}
          <span className="text-sm text-muted-foreground">{facts}</span>
        </li>
      ))}
    </ul>
  );
}

export function DeviceSummary({ device }: { device: NetworkDeviceDetail }) {
  const host = device.host ? (
    <Link className={`underline underline-offset-4 ${TOUCH_LINK}`} to={assetPath(device.host.uid)}>
      {device.host.name}
    </Link>
  ) : null;
  return (
    <Section title={t('netdev.summary')}>
      <Details
        items={[
          [t('netdev.type'), device.deviceType ? t(`netdev.type.${device.deviceType}`) : null],
          [t('netdev.link'), linkName(device.linkType)],
          [t('netdev.tags'), device.tags.map((tag) => `#${tag}`).join(' ')],
          [t('netdev.host'), host],
          [t('netdev.lastSeen'), lastSeenText(device)],
          [t('netdev.macs'), device.macs.length > 0 ? <Macs key="macs" device={device} /> : null],
          [t('netdev.notes'), device.notes],
        ]}
      />
    </Section>
  );
}

/** Addresses only sources know; the recorded ones have their own section below. */
export function ObservedAddresses({ device }: { device: NetworkDeviceDetail }) {
  const observed = device.addresses.filter((item) => item.origin === 'observed');
  if (observed.length === 0) return null;
  return (
    <Section title={t('netdev.observedAddresses')}>
      <ul className="flex flex-col gap-1">
        {observed.map((item) => (
          <li key={`${item.network?.uid}-${item.address}`} className="break-words">
            <span className="font-mono">{item.address}</span>{' '}
            <CopyButton
              iconOnly
              text={item.address}
              label={t('inventory.copyValue', { label: item.address })}
              doneLabel={t('inventory.copied')}
              className="size-6 p-0"
            />{' '}
            <span className="text-sm text-muted-foreground">
              {item.network?.name ?? t('netdev.noNetwork')}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
