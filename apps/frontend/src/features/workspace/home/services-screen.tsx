import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

import { ServicesGroupList, ServicesStates } from './services-states';
import { useServicesScreen, type ServicesScreenProps } from './use-services-screen';
import { ServicesFooter, ServicesPinned } from './services-extras';
import { ServicesOverlays } from './services-overlays';
import { ServicesRail } from './services-rail';
import { ServicesTop } from './services-top';
import { ServicesWidgetsSection } from './services-widgets-section';
import { ServicesEditor } from './services-editor';

export type { FocusRequest } from '@/features/workspace/use-service-page-focus';

/** The Services view: service groups with status, filters, edit, and Organize mode. */
export function ServicesPage(props: ServicesScreenProps) {
  const screen = useServicesScreen(props);
  const { railed, organizing, widgets } = screen;

  const body = (
    <section
      aria-label={t('nav.services')}
      className={cn('flex min-w-0 flex-col gap-3 md:gap-4', organizing && 'pb-20 md:pb-0')}
    >
      <ServicesTop screen={screen} />
      <ServicesWidgetsSection screen={screen} />
      <ServicesPinned screen={screen} />
      <ServicesGroupList screen={screen} />
      <ServicesOverlays screen={screen} />
      <ServicesStates screen={screen} />

      <ServicesFooter screen={screen} />
    </section>
  );
  // The dialogs stay mounted wherever the cards are drawn.
  return (
    <>
      {railed ? (
        <ServicesRail screen={screen} body={body} />
      ) : (
        <>
          {body}
          {widgets.dialogs}
        </>
      )}
      <ServicesEditor screen={screen} />
    </>
  );
}
