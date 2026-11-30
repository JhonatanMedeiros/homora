import { widgetUI as widgetDockerContainers } from '@homora/widgets/docker-containers/ui';
import { widgetUI as widgetHealthchecksJobs } from '@homora/widgets/healthchecks-jobs/ui';
import { widgetUI as widgetHomeAssistantEntities } from '@homora/widgets/home-assistant-entities/ui';
import { widgetUI as widgetCoolifyResources } from '@homora/widgets/coolify-resources/ui';
import { widgetUI as widgetUptimeKumaMonitors } from '@homora/widgets/uptime-kuma-monitors/ui';
import { widgetUI as widgetCertificateExpiry } from '@homora/widgets/certificate-expiry/ui';
import { widgetUI as widgetMaintenanceSchedule } from '@homora/widgets/maintenance-schedule/ui';
import { widgetUI as widgetQuickLinks } from '@homora/widgets/quick-links/ui';
import { widgetUI as latencyHistory } from '@homora/widgets/latency-history/ui';
import { widgetUI as widgetAvailability } from '@homora/widgets/availability/ui';
import { widgetUI as widgetDomainExpiry } from '@homora/widgets/domain-expiry/ui';
import { widgetUI as widgetPublicIp } from '@homora/widgets/public-ip/ui';
import { widgetUI as widgetWeather } from '@homora/widgets/weather/ui';
import { widgetUI as widgetRssFeed } from '@homora/widgets/rss-feed/ui';
import { widgetUI as summary } from '@homora/widgets/homelab-summary/ui';
import { widgetUI as incidents } from '@homora/widgets/recent-incidents/ui';

import { widgetUI as widgetProblems } from '@homora/widgets/current-problems/ui';
import { widgetUI as widgetCalendar } from '@homora/widgets/calendar/ui';
import { widgetUI as clock } from '@homora/widgets/clock/ui';
import { widgetUI as countdown } from '@homora/widgets/countdown/ui';
import { widgetUI as note } from '@homora/widgets/note/ui';
import { localWidgetTypes, type LocalWidgetType } from '@homora/widgets/registry';
import type { WidgetUI } from '@homora/widgets/ui';
import { summaryWidgetUIs } from '@homora/widgets/summary/ui';
import { useClockPreferences } from '@/hooks/use-clock-preferences';
import { WidgetHost } from '@/components/widget-host';

const widgets = {
  ...summaryWidgetUIs,
  clock,
  countdown,
  note,
  calendar: widgetCalendar,
  'homelab-summary': summary,
  'recent-incidents': incidents,

  'current-problems': widgetProblems,
  'rss-feed': widgetRssFeed,
  weather: widgetWeather,
  'public-ip': widgetPublicIp,
  'domain-expiry': widgetDomainExpiry,
  'quick-links': widgetQuickLinks,
  availability: widgetAvailability,
  'latency-history': latencyHistory,

  'certificate-expiry': widgetCertificateExpiry,
  'maintenance-schedule': widgetMaintenanceSchedule,
  'uptime-kuma-monitors': widgetUptimeKumaMonitors,
  'coolify-resources': widgetCoolifyResources,
  'home-assistant-entities': widgetHomeAssistantEntities,
  'healthchecks-jobs': widgetHealthchecksJobs,
  'docker-containers': widgetDockerContainers,
} satisfies Record<LocalWidgetType, WidgetUI>;
export function getWidgetUI(type: string): WidgetUI | undefined {
  return Object.hasOwn(widgets, type) ? widgets[type as LocalWidgetType] : undefined;
}
export function listWidgetUI(): [string, WidgetUI][] {
  return localWidgetTypes.map((type) => [type, widgets[type]]);
}

/** The registry binds the top-bar slot to the module and its browser-local preferences. */
export function TopBarWidget() {
  const config = useClockPreferences();
  const View = clock.View;
  return (
    <WidgetHost>
      <View config={config} />
    </WidgetHost>
  );
}
