import { Link, useParams } from 'react-router';
import { Button } from '@homora/ui/button';
import { ToolCatalog } from '@/features/workspace/toolbox/catalog';
import { findTool, toolsPath } from '@/features/workspace/toolbox/registry';
import { ToolServicesProvider } from '@/features/workspace/toolbox/tool-services';
import { ToolSlot } from '@/features/workspace/toolbox/tool-slot';
import { t } from '@/i18n';
import { useShell } from '@/pages/shell-context';

function MissingTool() {
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-3xl">{t('tools.notFound')}</h1>
      <Button asChild variant="outline">
        <Link to={toolsPath}>{t('tools.back')}</Link>
      </Button>
    </section>
  );
}

/** `/tools` and `/tools/:slug`. An unknown slug stays inside the shell and offers the catalog. */
export function ToolsRoute() {
  const { profile, data } = useShell();
  const slug = useParams().slug;
  const email = profile.profile?.email ?? null;
  if (!slug) return <ToolCatalog accountEmail={email} />;
  if (!findTool(slug)) return <MissingTool />;
  return (
    <ToolServicesProvider services={data.services}>
      <ToolSlot slug={slug} services={data.services} />
    </ToolServicesProvider>
  );
}
