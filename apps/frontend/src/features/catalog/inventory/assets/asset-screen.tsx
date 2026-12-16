import type { NavigateFunction } from 'react-router';
import { inventoryAssetRoutes } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { AssetDetail } from './asset-detail';
import { AssetRelations } from './asset-relations';
import { BackLink } from '../back-link';
import { localToday } from '../labels';
import { assetPath, inventoryPath } from '../paths';
import { RecordActions } from '../records/index';
import { Loaded } from '../section';

/** One item and everything recorded about it. */
export function AssetScreen({ uid, navigate }: { uid: string; navigate: NavigateFunction }) {
  const asset = useApiQuery(inventoryAssetRoutes.get, {
    params: { uid },
    query: { today: localToday() },
  });
  return (
    <>
      <BackLink to={inventoryPath} />
      <Loaded query={asset} gone={t('inventory.record.gone')}>
        {(data) => (
          <AssetDetail
            asset={data}
            onDuplicated={(copy) => void navigate(assetPath(copy.uid))}
            actions={
              <RecordActions
                asset={data}
                onDeleted={() => void navigate(inventoryPath, { replace: true })}
              />
            }
          >
            <AssetRelations asset={data} />
          </AssetDetail>
        )}
      </Loaded>
    </>
  );
}
