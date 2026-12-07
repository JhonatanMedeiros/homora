import { MapPin } from 'lucide-react';
import { useWidgetHost } from '../../../ui/host.js';
import type { WidgetUI } from '../../../ui/types.js';
import { defaultPublicIpConfig, widgetPublicIpWidget, type PublicIpConfig } from '../definition.js';
import { Editor } from './editor.js';
import { PublicIpReady } from './public-ip-ready.js';
import { PublicIpStatus } from './public-ip-states.js';
import { usePublicIpReading, type PublicIpReading } from './use-public-ip-reading.js';

export function PublicIpView({ config }: { config: PublicIpConfig }) {
  const { readSource } = useWidgetHost();
  const reading = usePublicIpReading(config, readSource);
  return <PublicIpContent config={config} reading={reading} />;
}

export function PublicIpContent({
  config,
  reading,
}: {
  config: PublicIpConfig;
  reading: PublicIpReading;
}) {
  if (reading.status !== 'ready') return <PublicIpStatus reading={reading} />;
  return <PublicIpReady config={config} reading={reading} />;
}

export const widgetUI: WidgetUI = {
  name: 'pageWidgets.widgetPublicIp',
  description: 'pageWidgets.widgetPublicIpDesc',
  category: 'utilities',
  keywords: [
    'ip',
    'public ip',
    'ipv4',
    'ipv6',
    'network',
    'wan',
    'ipify',
    'icanhazip',
    'ip público',
    'rede',
  ],
  defaultConfig: defaultPublicIpConfig,
  parse: widgetPublicIpWidget.parseConfig,
  View: ({ config }) => <PublicIpView config={config as PublicIpConfig} />,
  Editor: ({ config, onChange }) => (
    <Editor config={config as PublicIpConfig} onChange={onChange} />
  ),
  Gallery: () => <MapPin aria-hidden="true" />,
  canSubmit: (config) => widgetPublicIpWidget.parseConfig(config) !== null,
};
