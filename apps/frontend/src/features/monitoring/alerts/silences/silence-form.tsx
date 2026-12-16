import { useRef } from 'react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { ConfirmSilence } from './silence-confirmation';
import { SilenceFormFields } from './silence-form-fields';
import { selectorSummary } from '../rule-editor/index';
import type { SelectorOption } from '../rule-editor/index';
import { useSilenceForm } from './use-silence-form';

export function SilenceForm({
  monitors,
  groups,
}: {
  monitors: SelectorOption[];
  groups: SelectorOption[];
}) {
  const form = useSilenceForm();
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <form className="flex flex-col gap-4" onSubmit={form.submit}>
        <SilenceFormFields form={form} monitors={monitors} groups={groups} />
        {form.invalid && <p role="alert">{t('alertCenter.silence.invalid')}</p>}
        <div>
          <Button ref={trigger} type="submit">
            {t('alertCenter.silence.create')}
          </Button>
        </div>
      </form>
      <ConfirmSilence
        input={form.input}
        summary={selectorSummary(form.input?.selector ?? {}, monitors, groups)}
        pending={form.create.isPending}
        error={form.create.isError}
        onClose={() => form.setInput(null)}
        onRestoreFocus={(event) => {
          event.preventDefault();
          trigger.current?.focus();
        }}
        onConfirm={() => {
          if (form.input) form.create.mutate(form.input);
        }}
      />
    </>
  );
}
