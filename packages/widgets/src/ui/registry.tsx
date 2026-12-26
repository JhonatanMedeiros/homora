import { widgetUI as widgetNetworkClients } from '../widgets/network-clients/ui/index.js';
import { widgetUI as widgetNetworkConnectivity } from '../widgets/network-connectivity/ui/index.js';
import { widgetUI as widgetBeszelSummary } from '../widgets/beszel-summary/ui/index.js';
import { widgetUI as widgetDockerContainers } from '../widgets/docker-containers/ui/index.js';
import { widgetUI as widgetHealthchecksJobs } from '../widgets/healthchecks-jobs/ui/index.js';
import { widgetUI as widgetHomeAssistantEntities } from '../widgets/home-assistant-entities/ui/index.js';
import { widgetUI as widgetCoolifyResources } from '../widgets/coolify-resources/ui/index.js';
import { widgetUI as widgetUptimeKumaMonitors } from '../widgets/uptime-kuma-monitors/ui/index.js';
import { widgetUI as widgetCertificateExpiry } from '../widgets/certificate-expiry/ui/index.js';
import { widgetUI as widgetMaintenanceSchedule } from '../widgets/maintenance-schedule/ui/index.js';
import { widgetUI as widgetQuickLinks } from '../widgets/quick-links/ui/index.js';
import { widgetUI as latencyHistory } from '../widgets/latency-history/ui/index.js';
import { widgetUI as widgetAvailability } from '../widgets/availability/ui/index.js';
import { widgetUI as widgetDomainExpiry } from '../widgets/domain-expiry/ui/index.js';
import { widgetUI as widgetPublicIp } from '../widgets/public-ip/ui/index.js';
import { widgetUI as widgetWeather } from '../widgets/weather/ui/index.js';
import { widgetUI as widgetRssFeed } from '../widgets/rss-feed/ui/index.js';
import { widgetUI as summary } from '../widgets/homelab-summary/ui/index.js';
import { widgetUI as incidents } from '../widgets/recent-incidents/ui/index.js';
import { widgetUI as widgetProblems } from '../widgets/current-problems/ui/index.js';
import { widgetUI as widgetCalendar } from '../widgets/calendar/ui/index.js';
import { widgetUI as clock } from '../widgets/clock/ui/index.js';
import { widgetUI as countdown } from '../widgets/countdown/ui/index.js';
import { widgetUI as note } from '../widgets/note/ui/index.js';
import type { LocalWidgetType } from '../registry.js';
import { summaryWidgetUIs } from './summary.js';
import type { WidgetUI } from './types.js';

/**
 * Every local widget UI the web host can mount. Relative imports, so a widget is mounted by
 * joining this list. A package subpath such as `./clock/ui` stays for direct imports and is not
 * required to mount. This file is TSX and is excluded from the React-free build.
 */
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
  'beszel-summary': widgetBeszelSummary,
  'network-connectivity': widgetNetworkConnectivity,
  'network-clients': widgetNetworkClients,
} satisfies Record<LocalWidgetType, WidgetUI>;

export const localWidgetUIs = widgets;
