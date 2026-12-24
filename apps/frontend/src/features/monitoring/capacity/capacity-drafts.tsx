import { useState } from 'react';
import { capacity } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { ImportedCapacity, type SourceOption } from './capacity-import';

export function ImportedDrafts({ options }: { options: SourceOption[] }) {
  const drafts = useApiQuery(capacity.imports);
  const [error, setError] = useState(false);
  if (!drafts.data || drafts.data.drafts.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">{t('capacitySettings.imports')}</h2>
      <p className="text-sm text-muted-foreground">{t('capacitySettings.importHint')}</p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t('capacitySettings.importError')}
        </p>
      )}
      {drafts.data.drafts.map((draft) => (
        <ImportedCapacity
          key={draft.id}
          draft={draft}
          options={options}
          onError={() => setError(true)}
        />
      ))}
    </div>
  );
}
