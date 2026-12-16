import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { FileField } from '@homora/ui/file-field';
import { t } from '@/i18n/index';
import type { ConnectionFormState } from './connection-model';

/** The certificate authority a connection trusts, kept out of the way until it is needed. */
export function ConnectionAdvancedFields({
  form,
  editing,
  hasCa,
  busy,
  onChange,
  onUpdate,
  onCaError,
}: {
  form: ConnectionFormState;
  editing: boolean;
  hasCa: boolean;
  busy: boolean;
  onChange: (patch: Partial<ConnectionFormState>) => void;
  onUpdate: (update: (current: ConnectionFormState) => ConnectionFormState) => void;
  onCaError: (message: string) => void;
}) {
  const set = onChange;
  return (
    <Collapsible defaultOpen={editing && hasCa} className="group/advanced border-t pt-4">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold">{t('connections.advanced')}</span>
          <span className="text-sm text-muted-foreground">{t('connections.advancedHint')}</span>
        </span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/advanced:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-4">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="connection-ca">{t('connections.ca')}</FieldLabel>
            <FileField
              chooseLabel={t('common.chooseFile')}
              removeLabel={(name) => t('common.removeFile', { name })}
              id="connection-ca"
              accept=".pem,.crt,.cer"
              disabled={busy}
              value={
                form.ca
                  ? { name: form.caName }
                  : editing && hasCa && !form.removeCa
                    ? {
                        name: t('connections.caSaved'),
                        description: t('connections.caSavedHint'),
                      }
                    : null
              }
              onClear={() => set({ ca: '', caName: '', removeCa: editing && hasCa && !form.ca })}
              onSelect={(file) => {
                if (file.size > 65536) {
                  onCaError(t('connections.caTooLarge'));
                  return;
                }
                void file
                  .text()
                  .then((ca) =>
                    onUpdate((current) => ({
                      ...current,
                      ca,
                      caName: file.name,
                      removeCa: false,
                    })),
                  )
                  .catch(() => onCaError(t('connections.caReadFailed')));
              }}
            />
          </Field>
        </FieldGroup>
      </CollapsibleContent>
    </Collapsible>
  );
}
