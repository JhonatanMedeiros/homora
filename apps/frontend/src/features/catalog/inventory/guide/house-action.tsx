import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { ViewLink } from './view-link';

export function HouseAction({ done }: { done: boolean }) {
  if (done) return <ViewLink view="house" />;
  return (
    <Button asChild className="self-start pointer-coarse:h-11">
      <Link to="/network/house">{t('netguide.house.action')}</Link>
    </Button>
  );
}
