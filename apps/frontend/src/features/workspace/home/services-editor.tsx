import { ServicePageEditor } from '@/features/catalog/service-page-editor';
import { useServiceEditor } from '@/features/catalog/use-service-editor';
import type { ServicesScreen } from './use-services-screen';

/**
 * The card form. It owns what is being typed, so a keystroke redraws the form and not the page
 * behind it. Mounted once at the root of the view: changing the layout keeps the draft.
 */
export function ServicesEditor({ screen }: { screen: ServicesScreen }) {
  const { formRoute, formSection, data, deps, navigate, announce, setSelected, hostData } = screen;
  const { overview, tagMap, sources, reloadTags, allCategories, services } = screen;
  const editor = useServiceEditor({
    formRoute,
    hostData,
    data,
    deps,
    navigate,
    announce,
    onSaved: () => setSelected(null),
    monitorSettings: overview?.settings,
    tagMap,
    onMonitoringSaved: sources.reloadOverview,
    onTagsSaved: reloadTags,
    initialSection: formSection,
  });
  return (
    <ServicePageEditor
      editor={editor}
      categories={allCategories}
      services={services}
      dependencies={deps.dependencies}
      onFocusEditTrigger={screen.focusEditTrigger}
    />
  );
}
