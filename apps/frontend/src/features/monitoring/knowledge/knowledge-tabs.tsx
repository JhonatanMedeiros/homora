import { useLocation } from 'react-router';
import { UnderlineTabs } from '@/components/underline-tabs';
import { t } from '@/i18n';
import { activityPath, insightsPath, libraryPath, memoryPath } from './paths';

const VIEWS = [
  { to: libraryPath, label: 'knowledge.view.library' },
  { to: memoryPath, label: 'knowledge.view.memory' },
  { to: insightsPath, label: 'knowledge.view.insights' },
  { to: activityPath, label: 'knowledge.view.activity' },
] as const;

export function KnowledgeTabs() {
  const { pathname } = useLocation();
  const active = VIEWS.find((view) => view.to === pathname)?.to ?? libraryPath;
  return (
    <UnderlineTabs
      label={t('knowledge.views')}
      active={active}
      items={VIEWS.map((view) => ({ id: view.to, label: t(view.label), to: view.to }))}
      className="-mt-2"
    />
  );
}
