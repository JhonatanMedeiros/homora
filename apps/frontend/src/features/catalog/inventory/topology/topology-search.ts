import type { Topology } from '@homora/contracts';

/**
 * What a search leaves on screen: the nodes that match by name, detail or link label, what they
 * are joined to, and the links that touch a match.
 */
export function searchTopology(data: Topology, search: string): Topology {
  const wanted = search.trim().toLocaleLowerCase();
  if (!wanted) return data;
  const matches = (text: string | null) => text?.toLocaleLowerCase().includes(wanted) === true;
  const found = new Set(
    data.nodes.filter((node) => matches(node.name) || matches(node.detail)).map((node) => node.id),
  );
  for (const link of data.links) if (matches(link.label)) found.add(link.from);
  const links = data.links.filter((link) => found.has(link.from) || found.has(link.to));
  const shown = new Set([...found, ...links.flatMap((link) => [link.from, link.to])]);
  return { ...data, links, nodes: data.nodes.filter((node) => shown.has(node.id)) };
}
