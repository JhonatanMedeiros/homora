import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { BackLink } from '../back-link';
import { ImportFileField, type ChosenFile } from './import-file-field';
import { ImportForm } from './import-form';
import { TemplateButton } from './import-template-button';
import { inventoryPath } from '../paths';
import { Section } from '../section';

export function ImportScreen() {
  const [file, setFile] = useState<ChosenFile | null>(null);
  const [done, setDone] = useState<{ created: number; skipped: number } | null>(null);
  return (
    <>
      <BackLink to={inventoryPath} />
      <PageHeader title={t('inventory.import.title')} description={t('inventory.import.hint')} />
      <Section title={t('inventory.import.file')} actions={<TemplateButton />}>
        <ImportFileField
          file={file}
          onChange={(chosen) => {
            setDone(null);
            setFile(chosen);
          }}
        />
        {file && !file.table ? <FormError>{t('inventory.import.unreadable')}</FormError> : null}
        {done ? <p role="status">{t('inventory.import.done', done)}</p> : null}
        {file?.table && !done ? (
          <ImportForm key={`${file.name}:${file.size}`} table={file.table} onDone={setDone} />
        ) : null}
      </Section>
    </>
  );
}
