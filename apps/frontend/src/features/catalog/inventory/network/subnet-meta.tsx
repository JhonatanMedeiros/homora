import { Badge } from '@homora/ui/badge';
import type { InventorySubnet } from '@homora/contracts';
import { CopyButton } from '@/components/copy-button';
import { t } from '@/i18n/index';
import { UtilizationBar } from '../utilization-bar';
import { subnetUsage } from './subnet-usage';

/** Copyable CIDR, optional VLAN tag, and IP recorded ratio for a subnet row. */
export function SubnetMeta({ subnet, vlanTag }: { subnet: InventorySubnet; vlanTag?: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
          {subnet.cidr}
          <CopyButton
            iconOnly
            text={subnet.cidr}
            label={t('inventory.copyValue', { label: subnet.cidr })}
            doneLabel={t('inventory.copied')}
            className="size-5 p-0"
          />
        </span>
        {vlanTag !== undefined && (
          <Badge variant="outline" className="font-mono text-xs">
            VLAN {vlanTag}
          </Badge>
        )}
        <span className="tabular-nums">{subnetUsage(subnet)}</span>
      </div>
      {subnet.percent !== null && <UtilizationBar percent={subnet.percent} className="max-w-xs" />}
    </div>
  );
}

/** Capacity bar and copyable network identifiers at the top of a subnet detail screen. */
export function SubnetSummaryStrip({ subnet }: { subnet: InventorySubnet }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
            {subnet.cidr}
            <CopyButton
              iconOnly
              text={subnet.cidr}
              label={t('inventory.copyValue', { label: subnet.cidr })}
              doneLabel={t('inventory.copied')}
              className="size-5 p-0"
            />
          </span>
          {subnet.gateway ? (
            <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">
              {t('inventory.ipam.gatewayIs', { address: subnet.gateway })}
              <CopyButton
                iconOnly
                text={subnet.gateway}
                label={t('inventory.copyValue', { label: subnet.gateway })}
                doneLabel={t('inventory.copied')}
                className="size-5 p-0"
              />
            </span>
          ) : null}
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">{subnetUsage(subnet)}</span>
      </div>
      {subnet.percent !== null && <UtilizationBar percent={subnet.percent} />}
    </div>
  );
}
