import { ExternalLink } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { InputGroup, InputGroupInput } from '@homora/ui/input-group';
import { Label } from '@homora/ui/label';
import { CopyButton } from '@/components/copy-button';
import { t } from '@/i18n';

/** Where the public page lives, with buttons that copy it and open it. */
export function PublicStatusAddress({
  address,
  enabled,
  onCopyFailed,
}: {
  address: string;
  enabled: boolean;
  onCopyFailed: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 p-4">
      <Label htmlFor="public-status-address" className="text-sm font-medium">
        {t('settings.public.address')}
      </Label>
      <div className="flex flex-wrap gap-2">
        <InputGroup className="min-w-60 flex-1">
          <InputGroupInput
            id="public-status-address"
            readOnly
            value={address}
            className="font-mono"
            onFocus={(event) => event.currentTarget.select()}
          />
        </InputGroup>
        <CopyButton
          text={address}
          label={t('settings.public.copy')}
          doneLabel={t('settings.public.copied')}
          onFailed={onCopyFailed}
        />
        <Button asChild variant="outline">
          <a href={address} target="_blank" rel="noopener noreferrer">
            <ExternalLink data-icon="inline-start" />
            {t('settings.public.open')}
          </a>
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {enabled ? t('settings.public.addressHint') : t('settings.public.addressOff')}
      </p>
    </div>
  );
}

export { PublicStatusBadges } from './public-status-badges';
