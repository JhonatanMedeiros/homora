import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { explained } from '@/lib/api-client';
import { queryClient } from '@/lib/server-state';
import { t } from '@/i18n';

/** A change touches counts, lists and details at once, so every inventory answer is read again. */
export const invalidateInventory = () =>
  queryClient.invalidateQueries({
    predicate: (query) => String(query.queryKey[0]).startsWith('/api/inventory'),
  });

type Options<Output> = {
  /** Shown as a toast when the change is saved. */
  success?: string;
  onSuccess?: (output: Output) => void;
};

/**
 * A write to the inventory. A refusal is the translated server message. A conflict reads the
 * records again, so the next attempt starts from what is stored now.
 */
export function useInventoryAction<Input, Output>(
  run: (input: Input) => Promise<Output>,
  { success, onSuccess }: Options<Output> = {},
) {
  return useMutation(
    {
      mutationFn: (input: Input) => explained(run(input), t('inventory.saveError')),
      onSuccess: async (output: Output) => {
        await invalidateInventory();
        if (success) toast.success(success);
        onSuccess?.(output);
      },
      onError: () => void invalidateInventory(),
    },
    queryClient,
  );
}
