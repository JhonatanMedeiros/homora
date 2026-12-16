import { useState } from 'react';
import { Button } from '@homora/ui/button';
import { SectionSkeleton } from '@/components/skeletons';
import { t } from '@/i18n/index';
import { SilenceForm } from './silence-form';
import { SilenceList } from './silence-list';
import { useSilenceReferences } from './use-silence-references';

function SilenceFormRegion() {
  const references = useSilenceReferences();
  if (references.failed)
    return (
      <div role="alert">
        {t('alertCenter.silence.referenceError')}{' '}
        <Button variant="outline" onClick={references.retry}>
          {t('alertCenter.retry')}
        </Button>
      </div>
    );
  return references.ready ? (
    <SilenceForm monitors={references.monitors} groups={references.groups} />
  ) : (
    <SectionSkeleton label={t('alertCenter.loading')} />
  );
}

export function SilenceHistory() {
  const [showForm, setShowForm] = useState(false);
  return (
    <section aria-labelledby="alert-silences-title" className="flex flex-col gap-4">
      <h2 id="alert-silences-title" className="text-lg font-semibold">
        {t('alertCenter.silence.title')}
      </h2>
      <p className="text-sm text-muted-foreground">{t('alertCenter.silence.explanation')}</p>
      <div>
        <Button
          variant="outline"
          aria-expanded={showForm}
          aria-controls="silence-form-region"
          onClick={() => setShowForm(!showForm)}
        >
          {t(showForm ? 'alertCenter.silence.hideForm' : 'alertCenter.silence.showForm')}
        </Button>
      </div>
      <div id="silence-form-region" hidden={!showForm}>
        {showForm && <SilenceFormRegion />}
      </div>
      <SilenceList />
    </section>
  );
}
