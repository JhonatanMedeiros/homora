import { en as widgetNetworkClients } from './widgets/network-clients/messages.en.js';
import { en as widgetNetworkConnectivity } from './widgets/network-connectivity/messages.en.js';
import { en as widgetBeszelSummary } from './widgets/beszel-summary/messages.en.js';
import { en as widgetDockerContainers } from './widgets/docker-containers/messages.en.js';
import { en as summaryWidgetMessages } from './summary-messages.en.js';
import { en as widgetHealthchecksJobs } from './widgets/healthchecks-jobs/messages.en.js';
import { en as widgetHomeAssistantEntities } from './widgets/home-assistant-entities/messages.en.js';
import { en as widgetCoolifyResources } from './widgets/coolify-resources/messages.en.js';
import { en as widgetUptimeKumaMonitors } from './widgets/uptime-kuma-monitors/messages.en.js';
import { en as widgetCertificateExpiry } from './widgets/certificate-expiry/messages.en.js';
import { en as widgetMaintenanceSchedule } from './widgets/maintenance-schedule/messages.en.js';
import { en as widgetQuickLinks } from './widgets/quick-links/messages.en.js';
import { en as latency } from './widgets/latency-history/messages.en.js';
import { en as widgetAvailability } from './widgets/availability/messages.en.js';
import { en as widgetDomainExpiry } from './widgets/domain-expiry/messages.en.js';
import { en as widgetPublicIp } from './widgets/public-ip/messages.en.js';
import { en as widgetWeather } from './widgets/weather/messages.en.js';
import { en as widgetRssFeed } from './widgets/rss-feed/messages.en.js';
import { en as summary } from './widgets/homelab-summary/messages.en.js';
import { en as incidents } from './widgets/recent-incidents/messages.en.js';
import { en as widgetProblems } from './widgets/current-problems/messages.en.js';
import { en as widgetCalendar } from './widgets/calendar/messages.en.js';
import { en as clock } from './widgets/clock/messages.en.js';
import { en as countdown } from './widgets/countdown/messages.en.js';
import { en as note } from './widgets/note/messages.en.js';
export const widgetEnglish = {
  ...clock,
  ...countdown,
  ...note,
  ...widgetCalendar,
  ...summaryWidgetMessages,
  ...summary,
  ...incidents,

  ...widgetProblems,
  ...widgetRssFeed,
  ...widgetWeather,
  ...widgetPublicIp,
  ...widgetDomainExpiry,
  ...widgetQuickLinks,
  ...widgetAvailability,
  ...latency,

  ...widgetCertificateExpiry,
  ...widgetMaintenanceSchedule,
  ...widgetUptimeKumaMonitors,
  ...widgetCoolifyResources,
  ...widgetHomeAssistantEntities,
  ...widgetHealthchecksJobs,
  ...widgetDockerContainers,
  ...widgetBeszelSummary,
  ...widgetNetworkConnectivity,
  ...widgetNetworkClients,
} as const;
