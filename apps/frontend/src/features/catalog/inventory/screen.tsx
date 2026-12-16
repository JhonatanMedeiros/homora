import type { NavigateFunction, Params } from 'react-router';
import { AssetScreen } from './assets/index';
import { DiagramScreen } from './diagram-editor/index';
import { EditAssetScreen } from './assets/index';
import { ImportScreen } from './importing/index';
import { LabelsScreen } from './labels-ui/index';
import { ListScreen, type ListName } from './list-screen';
import { RackScreen } from './racks/index';
import { SubnetScreen } from './network/index';

export type InventoryViewName =
  | ListName
  | 'diagram'
  | 'import'
  | 'labels'
  | 'rack'
  | 'subnet'
  | 'new-asset'
  | 'asset'
  | 'edit-asset';

type Props = { view: InventoryViewName; params: Params; navigate: NavigateFunction };

/** The screen an inventory address shows. */
export function InventoryScreen({ view, params, navigate }: Props) {
  const uid = params.uid ?? '';
  if (view === 'subnet') return <SubnetScreen key={uid} uid={uid} />;
  if (view === 'import') return <ImportScreen />;
  if (view === 'labels') return <LabelsScreen />;
  if (view === 'diagram') return <DiagramScreen key={uid} uid={uid} navigate={navigate} />;
  if (view === 'rack') return <RackScreen key={uid} uid={uid} navigate={navigate} />;
  if (view === 'asset') return <AssetScreen key={uid} uid={uid} navigate={navigate} />;
  if (view === 'edit-asset') return <EditAssetScreen key={uid} uid={uid} navigate={navigate} />;
  if (view === 'new-asset') return <EditAssetScreen key="new" uid={null} navigate={navigate} />;
  return <ListScreen view={view} />;
}
