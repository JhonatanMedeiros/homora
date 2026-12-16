import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Button } from '@homora/ui/button';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n/index';
import { runPath, withReturn } from '../paths';
import { randomKey } from '../random-key';
import { useStartRun } from './use-run-mutations';

/** Starts a run once, however many times it is pressed. */
export function StartChecklist({
  runbookId,
  incidentId,
  title,
}: {
  runbookId: number;
  incidentId?: number;
  title: string;
}) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [startKey] = useState(randomKey);
  const start = useStartRun(
    (run) => void navigate(withReturn(runPath(run.id), `${pathname}${search}`)),
  );
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        size="sm"
        disabled={start.isPending}
        aria-label={t('knowledge.run.startFor', { title })}
        onClick={() => start.mutate({ runbookId, incidentId, startKey })}
      >
        {t('knowledge.run.start')}
      </Button>
      <FormError>{start.error?.message}</FormError>
    </div>
  );
}
