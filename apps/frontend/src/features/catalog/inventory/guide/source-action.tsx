import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Check, Minus } from 'lucide-react';
import type { DeviceSource } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Disclosure } from '@homora/ui/disclosure';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { t } from '@/i18n';

/** What each kind of source reports, and what it does not, as its reference documents. */
const KINDS = {
  omada: { label: 'Omada', gives: ['clients', 'points'], lacks: ['traffic'] },
  unifi: { label: 'UniFi', gives: ['clients', 'points'], lacks: ['signalOptional'] },
  mikrotik: { label: 'MikroTik', gives: ['wireless', 'traffic'], lacks: ['wired'] },
  openwrt: { label: 'OpenWrt', gives: ['wireless', 'traffic', 'ports'], lacks: ['wired'] },
  opnsense: { label: 'OPNsense', gives: ['neighbors', 'traffic'], lacks: ['signal'] },
} as const;
type Kind = keyof typeof KINDS;
const isKind = (value: string): value is Kind => Object.hasOwn(KINDS, value);

function Reports({ kind }: { kind: Kind }) {
  const { gives, lacks } = KINDS[kind];
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
      {gives.map((item) => (
        <li key={item} className="flex items-start gap-2">
          <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
          {t(`netguide.reports.${item}`)}
        </li>
      ))}
      {lacks.map((item) => (
        <li key={item} className="flex items-start gap-2 text-muted-foreground">
          <Minus aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t(`netguide.lacks.${item}`)}
        </li>
      ))}
    </ul>
  );
}

export function SourceAction({
  sources,
  onWithout,
  skipping,
}: {
  sources: readonly DeviceSource[];
  onWithout: () => void;
  skipping: boolean;
}) {
  const [choice, setChoice] = useState<string>('');
  const id = useId();
  if (sources.length > 0)
    return (
      <p className="m-0 text-sm break-words">
        {t('netguide.source.connected', { names: sources.map((source) => source.name).join(', ') })}
      </p>
    );
  return (
    <div className="flex flex-col items-start gap-3">
      <p id={id} className="m-0 text-sm font-medium">
        {t('netguide.source.which')}
      </p>
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        className="flex-wrap"
        aria-labelledby={id}
        value={choice}
        onValueChange={(value) => value && setChoice(value)}
      >
        {Object.entries(KINDS).map(([kind, { label }]) => (
          <ToggleGroupItem key={kind} value={kind} className="px-3">
            {label}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value="none" className="px-3">
          {t('netguide.source.none')}
        </ToggleGroupItem>
      </ToggleGroup>
      {isKind(choice) ? (
        <>
          <Reports kind={choice} />
          <Disclosure label={t('netguide.source.needs')} className="-ml-3 max-w-full">
            <ul className="m-0 flex list-disc flex-col gap-1 pl-10 text-sm text-muted-foreground">
              <li>{t('netguide.source.needsAddress')}</li>
              <li>{t('netguide.source.needsCredential')}</li>
              <li>{t('netguide.source.needsCertificate')}</li>
            </ul>
          </Disclosure>
          <Button asChild className="pointer-coarse:h-11">
            <Link to="/manage/integrations" state={{ connect: choice, from: 'network-guide' }}>
              {t('netguide.source.action', { name: KINDS[choice].label })}
            </Link>
          </Button>
        </>
      ) : null}
      {choice === 'none' ? (
        <>
          <p className="m-0 max-w-prose text-sm text-muted-foreground">
            {t('netguide.source.noneText')}
          </p>
          <Button
            type="button"
            className="pointer-coarse:h-11"
            disabled={skipping}
            onClick={onWithout}
          >
            {t('netguide.source.without')}
          </Button>
        </>
      ) : null}
    </div>
  );
}
