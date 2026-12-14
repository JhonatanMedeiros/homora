export const playgroundEn = {
  'pg.badge': 'Simulated Playground',
  'pg.badgeShort': 'Playground',
  'pg.regionLabel': 'Homora Playground controls',
  'pg.scenario': 'Scenario',
  'pg.scenarioSwitch': 'Switch scenario',
  'pg.scenarioDescription':
    'Choose a fictional homelab baseline. Edits stay scoped to each scenario in this browser.',
  'pg.scenarioWhatToTry': 'Try next:',
  'pg.scenarioActive': 'Active',
  'pg.scenario.home-starter.name': 'Home Starter',
  'pg.scenario.home-starter.summary':
    'Small populated home dashboard with Core and Media groups, pinned favorites, and one slower service.',
  'pg.scenario.home-starter.task':
    'Reorder a card, inspect latency details, or simulate a slowdown.',
  'pg.scenario.media-server.name': 'Media Server',
  'pg.scenario.media-server.summary':
    'Fictional streaming, music, photos, books and media-automation stack across two pages with integration widgets.',
  'pg.scenario.media-server.task':
    'Organize media pages and compare normal vs empty widget states.',
  'pg.scenario.advanced-homelab.name': 'Advanced Homelab',
  'pg.scenario.advanced-homelab.summary':
    'Multiple Proxmox hosts, VMs/containers, service dependencies, integration widgets, and pending agent proposals.',
  'pg.scenario.advanced-homelab.task': 'Explore the host map and review a scripted agent proposal.',
  'pg.scenario.incident-simulation.name': 'Incident Simulation',
  'pg.scenario.incident-simulation.summary':
    'Active Core DNS outage with degraded storage, cascading downstream impact, live timeline, and alerts.',
  'pg.scenario.incident-simulation.task': 'Trace the incident timeline and simulate recovery.',
  'pg.scenario.monitoring.name': 'Monitoring',
  'pg.scenario.monitoring.summary':
    'Mixed service states (healthy, degraded, down, maintenance, unknown), probes, heartbeats, and capacity series.',
  'pg.scenario.monitoring.task':
    'Compare monitors, inspect history charts, and trigger simulated transitions.',
  'pg.scenario.empty-dashboard.name': 'Empty Dashboard',
  'pg.scenario.empty-dashboard.summary':
    'Clean starting point with zero services or user-created groups and honest empty states.',
  'pg.scenario.empty-dashboard.task':
    'Create your own page, group, and fictional service from scratch.',
  'pg.simulate': 'Simulate monitoring',
  'pg.simulateTitle': 'Simulated monitoring controls',
  'pg.simulateHint':
    'These controls update the browser-only event stream immediately without issuing real network probes.',
  'pg.simulateService': 'Target service',
  'pg.simulateNoServices': 'Add a service first to simulate monitoring events.',
  'pg.simulateFail': 'Simulate failure',
  'pg.simulateSlow': 'Simulate slowdown',
  'pg.simulateRecover': 'Simulate recovery',
  'pg.simulateClockPause': 'Pause clock',
  'pg.simulateClockResume': 'Resume clock',
  'pg.simulateClockStep': 'Advance +5m',
  'pg.simulateClockPaused': 'Clock paused',
  'pg.simulateClockRunning': 'Clock running',
  'pg.simulateDoneFail': 'Simulated failure recorded for {name}.',
  'pg.simulateDoneSlow': 'Simulated slowdown recorded for {name}.',
  'pg.simulateDoneRecover': 'Simulated recovery recorded for {name}.',
  'pg.tour': 'Tour',
  'pg.tourRestart': 'Restart tour',
  'pg.tourSkip': 'Skip tour',
  'pg.tourBack': 'Previous',
  'pg.tourNext': 'Next',
  'pg.tourFinish': 'Finish tour',
  'pg.tourProgress': 'Step {current} of {total}',
  'pg.tourTargetMissing':
    'You already modified or removed the suggested target — your edits are preserved. Use the action below to jump straight there.',
  'pg.tourGoThere': 'Go to this view',
  'pg.tourStep.organize.title': '1. Organize your dashboard',
  'pg.tourStep.organize.body':
    'Open Services to reorder cards, create groups or pages, and add fictional services. All edits stay in this browser.',
  'pg.tourStep.incident.title': '2. Simulate an outage & inspect latency',
  'pg.tourStep.incident.body':
    'Use Simulate monitoring to induce a failure or slowdown on any service, then inspect the latency chart and incident timeline.',
  'pg.tourStep.map.title': '3. Explore the Host Map',
  'pg.tourStep.map.body':
    'Switch to Advanced Homelab and open Map to inspect fictional hosts, VMs/containers, and service dependencies.',
  'pg.tourStep.proposals.title': '4. Review an agent proposal',
  'pg.tourStep.proposals.body':
    'Open Agents in Advanced Homelab to preview an exact diff and approve or reject a scripted proposal with human review.',
  'pg.reset': 'Reset',
  'pg.resetScenario': 'Reset current scenario',
  'pg.resetScenarioTitle': 'Reset {scenario}?',
  'pg.resetScenarioBody':
    'Restores {scenario} to its starting baseline. Edits in other scenarios remain untouched.',
  'pg.resetScenarioConfirm': 'Restore scenario',
  'pg.resetAll': 'Clear all Playground data',
  'pg.resetAllTitle': 'Clear all Playground data?',
  'pg.resetAllBody':
    'Removes every Playground scenario edit, appearance choice, and preference saved in this browser and returns to fresh Home Starter. Installed Homora preferences are not affected.',
  'pg.resetAllConfirm': 'Clear all data',
  'pg.resetCancel': 'Cancel',
  'pg.resetScenarioDone': 'Scenario restored to baseline.',
  'pg.resetAllDone': 'All Playground data cleared.',
  'pg.share': 'Copy link',
  'pg.shareCopied':
    'Canonical Playground homepage URL copied. Opening it starts fresh Home Starter without your edits.',
  'pg.shareFailed': 'Could not copy link to clipboard.',
  'pg.install': 'Install Homora',
  'pg.privacy': 'Privacy & limits',
  'pg.privacyTitle': 'Browser-only simulation & privacy',
  'pg.privacyLocalOnly':
    'Everything runs locally in your browser with simulated fixtures. No real network checks, DNS probes, credentials, or external telemetry are sent.',
  'pg.privacyFictional':
    'Use fictitious names and example addresses only (such as *.example or 192.0.2.x). Never enter real passwords, tokens, or private infrastructure details.',
  'pg.privacySharedDevice':
    'Your edits persist in this browser so you can continue later. On a shared device, use "Clear all Playground data" when finished.',
  'pg.privacyNoTransfer':
    'Playground configurations cannot be exported or transferred to a real Homora installation. Follow the installation guide to set up Homora locally.',
  'pg.storageMemoryOnly': 'In-memory only (saving unavailable)',
  'pg.storageMemoryDetail':
    'Browser storage is blocked or full. Changes remain active for this tab only and will not persist after reload.',
  'pg.storageCorrupted':
    'Saved Playground data could not be read and was restored to a clean baseline.',
  'pg.storageResetOtherTab':
    'Playground data was cleared in another tab. This tab has been reset to Home Starter.',
  'pg.limitNoticeTitle': 'Unavailable in Playground',
  'pg.limitSensitive':
    'Accounts, credentials, real MCP tokens, device pairing, live notification delivery, Docker discovery, custom CSS, background uploads, and backup export/import are disabled in this static simulation.',
  'pg.limitMonitoring':
    'Monitoring checks and latencies are generated locally by the simulation clock—no real hosts are probed.',
  'pg.limitIntegrations':
    'Integrations display bundled fixture snapshots (normal, empty, and unavailable examples) without contacting real services or asking for credentials.',
  'pg.limitAgents':
    'Agent proposals are scripted locally so you can test human-in-the-loop review without issuing tokens or connecting external MCP clients.',
  'pg.limitAppearance':
    'Theme, interface style, accent colors, bundled backgrounds, and card translucency work locally. Arbitrary CSS and file uploads are disabled in Playground.',
  'pg.serviceSimulatedNote':
    'Simulated service — external launches are disabled in Playground. Use fictitious values only.',
  'pg.close': 'Close',
} as const;

export type PlaygroundMessageKey = keyof typeof playgroundEn;
