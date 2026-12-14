import { Button } from '@homora/ui/button';
import { useNavigate } from 'react-router';
import { t } from '@/i18n';
import { TV_PATH } from '@/lib/tv-route';
import { TrustedWarning } from './trusted-warning';

export function TvSettings() {
  const navigate = useNavigate();
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <h2 className="text-xl font-semibold">{t('tv.title')}</h2>
      <p className="text-sm text-muted-foreground">{t('tvSetup.intro')}</p>
      <TrustedWarning />
      <Button type="button" className="w-fit" onClick={() => void navigate(TV_PATH)}>
        {t('tvSetup.open')}
      </Button>
    </div>
  );
}
