/** An invented example of what a step puts on screen, marked as one so it is not read as data. */
import type { ReactNode } from 'react';
import { DeviceArt, type ArtKind } from '@/components/device-art';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import type { GuideStepId } from './use-guide';

function Row({ art, name, facts }: { art: ArtKind; name: string; facts: string }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <DeviceArt kind={art} className="size-8 shrink-0" />
      <span className="min-w-0 flex-1 text-sm">{name}</span>
      <span className="text-right text-sm text-muted-foreground">{facts}</span>
    </li>
  );
}

const Rows = ({ children }: { children: ReactNode }) => (
  <ul className="m-0 flex list-none flex-col divide-y p-0">{children}</ul>
);

function Hours() {
  return (
    <>
      <div aria-hidden="true" className="flex gap-0.5">
        {Array.from({ length: 24 }, (_, hour) => (
          <span
            key={hour}
            className={cn('h-4 flex-1 rounded-sm', hour === 15 ? 'bg-destructive' : 'bg-success')}
          />
        ))}
      </div>
      <p className="m-0 mt-2 text-sm text-muted-foreground">{t('netguide.preview.hours')}</p>
    </>
  );
}

function Path() {
  const stops = [
    ['internet', 'network.tab.internet'],
    ['router', 'netdev.type.router'],
    ['laptop', 'network.tab.devices'],
  ] as const;
  return (
    <ol className="m-0 flex list-none items-center p-0 text-center text-sm">
      {stops.map(([art, name], index) => (
        <li key={art} className={cn('flex items-center', index > 0 && 'flex-1')}>
          {index > 0 ? <span aria-hidden="true" className="mx-2 h-0.5 flex-1 bg-primary" /> : null}
          <span className="flex flex-col items-center gap-1">
            <DeviceArt kind={art} className="size-10" />
            {t(name)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Rooms() {
  const rooms = [
    ['living', 'border-success', 'signal.good'],
    ['kitchen', 'border-success', 'signal.good'],
    ['bedroom', 'border-warning', 'signal.weak'],
  ] as const;
  return (
    <ul className="m-0 grid list-none grid-cols-3 gap-1 p-0">
      {rooms.map(([room, tone, signal]) => (
        <li
          key={room}
          className={cn('flex flex-col rounded-sm border-2 p-2 text-sm break-words', tone)}
        >
          {t(`netguide.preview.${room}`)}
          <span className="text-xs text-muted-foreground">{t(`netguide.preview.${signal}`)}</span>
        </li>
      ))}
    </ul>
  );
}

const CONTENT: Partial<Record<GuideStepId, () => ReactNode>> = {
  internet: Hours,
  devices: () => (
    <Rows>
      <Row art="laptop" name={t('netguide.preview.laptop')} facts="Wi-Fi · -52 dBm" />
      <Row art="tv" name={t('netguide.preview.tv')} facts={t('netguide.preview.wired')} />
      <Row art="phone" name={t('netguide.preview.phone')} facts="Wi-Fi · -68 dBm" />
    </Rows>
  ),
  names: () => (
    <Rows>
      <Row art="unknown" name="android-3f2a" facts={t('netguide.preview.before')} />
      <Row art="phone" name={t('netguide.preview.named')} facts={t('netguide.preview.after')} />
    </Rows>
  ),
  entry: Path,
  house: Rooms,
};

export function Preview({ step }: { step: GuideStepId }) {
  const Content = CONTENT[step];
  if (!Content) return null;
  return (
    <figure className="m-0 rounded-md border border-dashed p-3">
      <figcaption className="mb-2 text-xs text-muted-foreground">
        {t('netguide.preview')}
      </figcaption>
      <Content />
    </figure>
  );
}
