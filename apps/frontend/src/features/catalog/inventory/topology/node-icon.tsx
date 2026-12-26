/** What a node is drawn as: the chosen icon, else what a person stated it is. */
import { Globe, Layers, Network } from 'lucide-react';
import type { TopologyNode } from '@homora/contracts';
import { DeviceArt, type ArtKind } from '@/components/device-art';
import { ServiceIcon } from '@/components/service-icon';

/** Networks and services are not things with a shape; they keep a symbol. */
const SYMBOLS = { subnet: Network, vlan: Layers, service: Globe };

/** A record draws what a person stated it is, never a guess from its name. */
const artOf = ({ kind, deviceType }: TopologyNode): ArtKind => {
  if (kind === 'internet' || kind === 'access-point') return kind;
  return deviceType ?? 'unknown';
};

function Fallback({ node }: { node: TopologyNode }) {
  const { kind } = node;
  if (kind !== 'subnet' && kind !== 'vlan' && kind !== 'service')
    return <DeviceArt kind={artOf(node)} />;
  const Glyph = SYMBOLS[kind];
  return <Glyph aria-hidden="true" />;
}

export function NodeIcon({ node }: { node: TopologyNode }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center [&_img]:size-5 [&>svg]:size-4 [&>svg[data-art]]:size-7">
      {node.icon ? <ServiceIcon icon={node.icon} name={node.name} /> : <Fallback node={node} />}
    </span>
  );
}
