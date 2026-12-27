/** What the drawing's lines and nodes need from the map that holds them, however deep they sit. */
import { createContext } from 'react';
import type { Topology } from '@homora/contracts';
import type { LinkRate } from './link-rate';

export type MapActions = {
  view: Topology['view'];
  linkRates: ReadonlyMap<string, LinkRate>;
  nodeRates: ReadonlyMap<string, LinkRate>;
  /** Null while a search holds everything open. */
  toggleBranch: ((id: string) => void) | null;
  addLink: (uid: string, nodeId: string) => void;
  edit: (uid: string, nodeId: string) => void;
};

const nothing = () => {};

export const MapContext = createContext<MapActions>({
  view: 'physical',
  linkRates: new Map(),
  nodeRates: new Map(),
  toggleBranch: null,
  addLink: nothing,
  edit: nothing,
});
