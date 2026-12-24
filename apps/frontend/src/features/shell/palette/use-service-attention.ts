import { toast } from 'sonner';
import { useAcknowledgements } from '@/features/workspace/use-acknowledgements';
import { useHomeAttentionActions } from '@/features/workspace/use-home-attention-actions';
import { isQuiet } from '@/features/workspace/acknowledgements';
import { useStatusOverview } from '@/hooks/use-status-overview';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n/index';

/** Pin and acknowledgement of one service, read only while its actions are on screen. */
export function useServiceAttention(
  id: number,
  onPin: (id: number, pinned: boolean) => Promise<boolean>,
) {
  const attention = useAcknowledgements();
  const overview = useStatusOverview();
  const now = useNow();
  const actions = useHomeAttentionActions({ data: { pin: onPin }, attention, overview });
  const incident = overview?.open[id]?.id;
  const unacknowledge = async () => {
    if (!(await attention.clear([id]))) toast.error(t('attention.clearFailed'));
  };
  return {
    ...actions,
    unacknowledge,
    incident,
    quiet: isQuiet(attention.marks[id], incident, now),
  };
}
