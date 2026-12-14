import type { NavigateFunction } from 'react-router';
import { inventoryAssetRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { AssetDetail } from './asset-detail';
import { BackLink } from './back-link';
import { localToday } from './labels';
import { assetPath, inventoryPath } from './paths';
import { Loaded } from './section';

/** One item and everything recorded about it. */
export function AssetScreen({ uid, navigate }: { uid: string; navigate: NavigateFunction }) {
  const asset = useApiQuery(inventoryAssetRoutes.get, {
    params: { uid },
    query: { today: localToday() },
  });
  return (
    <>
      <BackLink to={inventoryPath} />
      <Loaded query={asset}>
        {(data) => (
          <AssetDetail asset={data} onDuplicated={(copy) => void navigate(assetPath(copy.uid))} />
        )}
      </Loaded>
    </>
  );
}
