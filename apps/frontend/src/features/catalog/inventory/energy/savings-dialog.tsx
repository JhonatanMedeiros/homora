import { Button } from '@homora/ui/button';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { inventoryEnergyRoutes, type EnergyRow } from '@homora/contracts';
import { FormError } from '@/components/form-error';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { api, explained } from '@/lib/api-client';
import { queryClient } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { SavingsForm, SavingsResult } from './savings-form';

type Props = { row: EnergyRow; period: { from: string; to: string } };

function Savings({ row, period }: Props) {
  const preview = useMutation(
    {
      mutationFn: (input: { watts: string; hours: string; currency: string }) =>
        explained(
          api.request(inventoryEnergyRoutes.preview, {
            body: { ...period, assetUid: row.assetUid, ...input },
          }),
          t('inventory.saveError'),
        ),
    },
    queryClient,
  );
  return (
    <div className="flex flex-col gap-4">
      <SavingsForm
        currency={row.costs[0]?.currency ?? ''}
        pending={preview.isPending}
        onCompare={(input) => preview.mutate(input)}
      />
      {preview.error ? <FormError>{preview.error.message}</FormError> : null}
      <p aria-live="polite" className="text-sm">
        {preview.data ? <SavingsResult {...preview.data} /> : null}
      </p>
    </div>
  );
}

/** What another draw would have cost, computed without saving anything. */
export function SavingsDialog(props: Props) {
  const [open, setOpen] = useState(false);
  const label = t('inventory.energy.compareNamed', { name: props.row.name });
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        {t('inventory.energy.whatIf')}
      </Button>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title={label}
        description={t('inventory.energy.compareHint')}
      >
        {open ? <Savings {...props} /> : null}
      </ResponsiveDialog>
    </>
  );
}
