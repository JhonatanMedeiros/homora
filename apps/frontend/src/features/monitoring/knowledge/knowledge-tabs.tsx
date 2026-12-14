import { NavLink } from 'react-router';
import { buttonVariants } from '@homora/ui/button';
import { t } from '@/i18n';
import { activityPath, insightsPath, libraryPath, memoryPath } from './paths';

const VIEWS = [
  { to: libraryPath, label: 'knowledge.view.library' },
  { to: memoryPath, label: 'knowledge.view.memory' },
  { to: insightsPath, label: 'knowledge.view.insights' },
  { to: activityPath, label: 'knowledge.view.activity' },
] as const;

export function KnowledgeTabs() {
  return (
    <nav aria-label={t('knowledge.views')} className="flex flex-wrap gap-2">
      {VIEWS.map((view) => (
        <NavLink
          key={view.to}
          to={view.to}
          end
          className={({ isActive }) =>
            buttonVariants({ variant: isActive ? 'secondary' : 'ghost', size: 'sm' })
          }
        >
          {t(view.label)}
        </NavLink>
      ))}
    </nav>
  );
}
