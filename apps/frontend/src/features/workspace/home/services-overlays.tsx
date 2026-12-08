import { ServiceDrawer } from '@/features/catalog/service-drawer';
import { ServicePageOverlays } from '@/features/workspace/home/service-page-overlays';
import type { ServicesScreen } from './use-services-screen';

/** The service sheet and the dialogs the Services view opens over the groups. */
export function ServicesOverlays({ screen }: { screen: ServicesScreen }) {
  const { navigate, services, refresh, resourceLinks, resourceReview, setResourceReview } = screen;
  const { uptimeRange, setUptimeRange, sheetService, detailsOf, details } = screen;
  const { suggestOpen, setSuggestOpen, removingGroup, setRemovingGroup, deleteGroup } = screen;
  return (
    <>
      <ServiceDrawer
        {...(sheetService
          ? detailsOf(sheetService)
          : { blocked: false, range: uptimeRange, onRangeChange: setUptimeRange })}
        service={sheetService}
        onClose={details.close}
      />
      <ServicePageOverlays
        services={services}
        suggestionsOpen={suggestOpen}
        onSuggestionsOpenChange={setSuggestOpen}
        onRefresh={refresh}
        onChooseHostManually={(service) => {
          setSuggestOpen(false);
          navigate(`/manage/services/${service.id}/edit`);
        }}
        resourceReviewId={resourceReview}
        resourceByService={resourceLinks.byService}
        onCloseResource={() => setResourceReview(null)}
        onReloadResource={resourceLinks.reload}
        removingGroup={removingGroup}
        onRemovingGroupChange={setRemovingGroup}
        onDeleteGroup={deleteGroup}
      />
    </>
  );
}
