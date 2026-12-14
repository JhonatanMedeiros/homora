import { Button } from '@homora/ui/button';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { t } from '@/i18n';

export function BackLink({ to }: { to: string }) {
  return (
    <Button asChild variant="ghost" size="sm" className="self-start">
      <Link to={to}>
        <ArrowLeft data-icon="inline-start" />
        {t('inventory.back')}
      </Link>
    </Button>
  );
}
