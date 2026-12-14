import { useState } from 'react';
import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { ToolColumns, ToolOutput, ToolTextField } from '../tool-fields';
import { ToolScreen } from '../tool-screen';
import { useToolDraft } from '../use-tool-draft';
import { QR_MAX_CHARS, qrChoices, reviewQrDestination, type QrFailure } from './qr-destination';
import { QrFiles } from './qr-result';

const EXAMPLE = { url: 'https://files.example/library' };

function problem(error: QrFailure): string {
  if (error === 'empty') return t('tools.qr.error.empty');
  if (error === 'credentials') return t('tools.qr.error.credentials');
  if (error === 'secret') return t('tools.qr.error.secret');
  if (error === 'length') return t('tools.qr.error.length', { limit: String(QR_MAX_CHARS) });
  return t('tools.qr.error.scheme');
}

/** A local code for one http(s) address. The address is shown before the image exists. */
export default function QrTool({ services }: { services: readonly Service[] }) {
  const draft = useToolDraft('qr', EXAMPLE);
  const [choiceId, setChoiceId] = useState('');
  const [code, setCode] = useState('');
  const url = draft.fields.url ?? '';
  const reviewed = reviewQrDestination(url);
  const choices = qrChoices(services);
  const selected = choices.some((choice) => choice.id === choiceId) ? choiceId : '';
  const generated = reviewed.ok && code === reviewed.destination;
  return (
    <ToolScreen
      title={t('tools.qr.title')}
      description={t('tools.qr.description')}
      example={<p>{t('tools.qr.example')}</p>}
      onClear={() => {
        if (!draft.clear()) return;
        setChoiceId('');
        setCode('');
      }}
    >
      <p className="text-sm text-muted-foreground">{t('tools.qr.limits')}</p>
      <p role="note" className="text-sm text-muted-foreground">
        {t('tools.qr.warning')}
      </p>
      <ToolColumns
        input={
          <div className="flex flex-col gap-4">
            {choices.length > 0 ? (
              <Field>
                <FieldLabel htmlFor="qr-service">{t('tools.qr.service')}</FieldLabel>
                <FormSelect
                  id="qr-service"
                  value={selected}
                  onChange={(event) => {
                    const choice = choices.find((item) => item.id === event.target.value);
                    setChoiceId(choice?.id ?? '');
                    if (!choice) return;
                    setCode('');
                    draft.update({ url: choice.destination });
                  }}
                >
                  <FormSelectOption value="">{t('tools.qr.manual')}</FormSelectOption>
                  {choices.map((choice) => (
                    <FormSelectOption key={choice.id} value={choice.id}>
                      {choice.label}
                    </FormSelectOption>
                  ))}
                </FormSelect>
              </Field>
            ) : null}
            <ToolTextField
              id="qr-url"
              label={t('tools.qr.url')}
              value={url}
              error={reviewed.ok ? undefined : problem(reviewed.error)}
              onChange={(value) => {
                setChoiceId('');
                setCode('');
                draft.update({ url: value });
              }}
            />
            <Button
              type="button"
              disabled={!reviewed.ok || generated}
              onClick={() => {
                if (reviewed.ok) setCode(reviewed.destination);
              }}
            >
              {t('tools.qr.generate')}
            </Button>
          </div>
        }
        output={
          <ToolOutput label={t('tools.output')} live>
            {reviewed.ok ? (
              <div className="flex flex-col gap-3">
                <p className="font-mono text-sm break-all">{reviewed.destination}</p>
                {generated ? (
                  <QrFiles destination={reviewed.destination} revision={draft.revision} />
                ) : (
                  <p>{t('tools.qr.pending')}</p>
                )}
              </div>
            ) : (
              <p>{t('tools.qr.pending')}</p>
            )}
          </ToolOutput>
        }
      />
    </ToolScreen>
  );
}
