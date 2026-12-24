import { useState } from 'react';
import { useNavigate } from 'react-router';
import { capacity } from '@homora/contracts';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@homora/ui/alert-dialog';
import { Button } from '@homora/ui/button';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { t } from '@/i18n/index';
import type { Series } from './capacity-state';

export function RetireMetric({ item }: { item: Series }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function retire() {
    setFailed(false);
    setBusy(true);
    try {
      await api.request(capacity.retire, { params: { id: item.id } });
      await invalidate(capacity.list);
      void navigate('/manage/capacity');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col items-start gap-2">
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t('capacitySettings.retireError')}
        </p>
      )}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogTrigger asChild>
          <Button type="button" variant="ghost" className="text-destructive">
            {t('capacitySettings.retire')}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('capacitySettings.retireTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('capacitySettings.retireHint')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('capacitySettings.cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={busy} onClick={() => void retire()}>
              {t('capacitySettings.retire')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
