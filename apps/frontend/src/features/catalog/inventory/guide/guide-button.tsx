import { useNavigate } from 'react-router';
import { BookOpen } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { useGuideChange, useNetworkGuide } from './use-guide';

/** Brings the guide back, from any view of the Network page. Absent while it is on screen. */
export function GuideButton({ onOverview }: { onOverview: boolean }) {
  const { guide } = useNetworkGuide();
  const change = useGuideChange();
  const navigate = useNavigate();
  if (!guide || (onOverview && !guide.dismissed)) return null;
  return (
    <Button
      type="button"
      variant="outline"
      className="pointer-coarse:h-11"
      disabled={change.isPending}
      onClick={() =>
        change.mutate({ dismissed: false }, { onSuccess: () => void navigate('/network') })
      }
    >
      <BookOpen aria-hidden="true" data-icon="inline-start" />
      {t('netguide.open')}
    </Button>
  );
}
