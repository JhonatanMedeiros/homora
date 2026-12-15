import { ImportInventory } from './import-inventory';
import { ImportRunbooks } from './import-runbooks';
import type { useConfigTransfer } from './use-config-transfer';

/** The parts of a file that ask their own questions before importing. */
export function ImportExtras({ transfer }: { transfer: ReturnType<typeof useConfigTransfer> }) {
  const plan = transfer.preview?.plan;
  return (
    <>
      {plan?.runbooks && (
        <ImportRunbooks
          runbooks={plan.runbooks}
          copy={transfer.copyRunbooks}
          onCopy={transfer.setCopyRunbooks}
        />
      )}
      {plan?.inventory && (
        <ImportInventory
          report={plan.inventory}
          copy={transfer.copyInventory}
          onCopy={transfer.setCopyInventory}
        />
      )}
    </>
  );
}
