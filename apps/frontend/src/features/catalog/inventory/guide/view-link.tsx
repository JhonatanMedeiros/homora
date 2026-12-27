import { Link } from 'react-router';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

/** Where the result of a finished step is. */
export function ViewLink({ view }: { view: 'topology' | 'house' }) {
  return (
    <Button asChild variant="outline" className="self-start pointer-coarse:h-11">
      <Link to={`/network/${view}`}>{t('netguide.see', { view: t(`network.tab.${view}`) })}</Link>
    </Button>
  );
}
