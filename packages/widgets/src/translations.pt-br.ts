import { ptBR as widgetNetworkClientsPt } from './widgets/network-clients/messages.pt-br.js';
import { ptBR as widgetNetworkConnectivityPt } from './widgets/network-connectivity/messages.pt-br.js';
import { ptBR as widgetBeszelSummaryPt } from './widgets/beszel-summary/messages.pt-br.js';
import type { widgetEnglish } from './translations.en.js';
import { ptBR as widgetDockerContainersPt } from './widgets/docker-containers/messages.pt-br.js';
import { ptBR as summaryWidgetMessagesPt } from './summary-messages.pt-br.js';
import { ptBR as widgetHealthchecksJobsPt } from './widgets/healthchecks-jobs/messages.pt-br.js';
import { ptBR as widgetHomeAssistantEntitiesPt } from './widgets/home-assistant-entities/messages.pt-br.js';
import { ptBR as widgetCoolifyResourcesPt } from './widgets/coolify-resources/messages.pt-br.js';
import { ptBR as widgetUptimeKumaMonitorsPt } from './widgets/uptime-kuma-monitors/messages.pt-br.js';
import { ptBR as widgetCertificateExpiryPt } from './widgets/certificate-expiry/messages.pt-br.js';
import { ptBR as widgetMaintenanceSchedulePt } from './widgets/maintenance-schedule/messages.pt-br.js';
import { ptBR as widgetQuickLinksPt } from './widgets/quick-links/messages.pt-br.js';
import { ptBR as latencyPt } from './widgets/latency-history/messages.pt-br.js';
import { ptBR as widgetAvailabilityPt } from './widgets/availability/messages.pt-br.js';
import { ptBR as widgetDomainExpiryPt } from './widgets/domain-expiry/messages.pt-br.js';
import { ptBR as widgetPublicIpPt } from './widgets/public-ip/messages.pt-br.js';
import { ptBR as widgetWeatherPt } from './widgets/weather/messages.pt-br.js';
import { ptBR as widgetRssFeedPt } from './widgets/rss-feed/messages.pt-br.js';
import { ptBR as summaryPt } from './widgets/homelab-summary/messages.pt-br.js';
import { ptBR as incidentsPt } from './widgets/recent-incidents/messages.pt-br.js';
import { ptBR as widgetProblemsPt } from './widgets/current-problems/messages.pt-br.js';
import { ptBR as widgetCalendarPt } from './widgets/calendar/messages.pt-br.js';
import { ptBR as clockPt } from './widgets/clock/messages.pt-br.js';
import { ptBR as countdownPt } from './widgets/countdown/messages.pt-br.js';
import { ptBR as notePt } from './widgets/note/messages.pt-br.js';
export const widgetPortuguese: Record<keyof typeof widgetEnglish, string> = {
  ...clockPt,
  ...countdownPt,
  ...notePt,
  ...widgetCalendarPt,
  ...summaryWidgetMessagesPt,
  ...summaryPt,
  ...incidentsPt,

  ...widgetProblemsPt,
  ...widgetRssFeedPt,
  ...widgetWeatherPt,
  ...widgetPublicIpPt,
  ...widgetDomainExpiryPt,
  ...widgetQuickLinksPt,
  ...widgetAvailabilityPt,
  ...latencyPt,

  ...widgetCertificateExpiryPt,
  ...widgetMaintenanceSchedulePt,
  ...widgetUptimeKumaMonitorsPt,
  ...widgetCoolifyResourcesPt,
  ...widgetHomeAssistantEntitiesPt,
  ...widgetHealthchecksJobsPt,
  ...widgetDockerContainersPt,
  ...widgetBeszelSummaryPt,
  ...widgetNetworkConnectivityPt,
  ...widgetNetworkClientsPt,
};
