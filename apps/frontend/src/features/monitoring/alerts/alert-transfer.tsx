import { useState } from 'react';
import {
  alertRouting,
  alertTransfer,
  portableAlertsSchema,
  type AlertTransferMapping,
  type PortableAlerts,
  type NotificationChannel,
} from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Textarea } from '@homora/ui/textarea';
import { Field, FieldLabel } from '@homora/ui/field';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@homora/ui/alert-dialog';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import { api } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';

type Kind = keyof AlertTransferMapping;
type SelectorOption = { id: number; name: string };
const emptyMapping = (): AlertTransferMapping => ({ monitors: [], groups: [], channels: [] });
function names(document: PortableAlerts, kind: Kind): string[] {
  const values = document.rules.flatMap((rule) => {
    if (kind === 'monitors') return rule.selector.monitors ?? [];
    if (kind === 'groups') return rule.selector.groups ?? [];
    return [
      ...(rule.action.kind === 'deliver' ? rule.action.channels : []),
      ...(rule.followUps ?? []).flatMap((step) => step.channels),
    ];
  });
  return [...new Set(values)];
}

function MappingFields({
  document,
  mapping,
  choices,
  change,
  disabled,
}: {
  document: PortableAlerts;
  mapping: AlertTransferMapping;
  choices: Record<Kind, SelectorOption[]>;
  change: (kind: Kind, name: string, id: string) => void;
  disabled: boolean;
}) {
  return (['monitors', 'groups', 'channels'] as const).map((kind) => {
    const refs = names(document, kind);
    if (refs.length === 0) return null;
    return (
      <fieldset key={kind} className="flex flex-col gap-3">
        <legend className="font-medium">{t(`alertTransfer.${kind}`)}</legend>
        {refs.map((name, index) => (
          <Field key={name}>
            <FieldLabel htmlFor={`transfer-${kind}-${index}`}>{name}</FieldLabel>
            <FormSelect
              id={`transfer-${kind}-${index}`}
              value={String(mapping[kind].find((entry) => entry.name === name)?.id ?? '')}
              disabled={disabled}
              onChange={(event) => change(kind, name, event.target.value)}
            >
              <FormSelectOption value="">{t('alertTransfer.unmapped')}</FormSelectOption>
              {choices[kind].map((choice) => (
                <FormSelectOption key={choice.id} value={String(choice.id)}>
                  {choice.name} (#{choice.id})
                </FormSelectOption>
              ))}
            </FormSelect>
          </Field>
        ))}
      </fieldset>
    );
  });
}

export function AlertTransfer({
  monitors,
  groups,
  channels,
}: {
  monitors: SelectorOption[];
  groups: SelectorOption[];
  channels: NotificationChannel[];
}) {
  const [text, setText] = useState('');
  const [mapping, setMapping] = useState<AlertTransferMapping>(emptyMapping);
  const [confirm, setConfirm] = useState(false);
  const [invalid, setInvalid] = useState(false);
  let document: PortableAlerts | undefined;
  try {
    const parsed = portableAlertsSchema.safeParse(JSON.parse(text) as unknown);
    if (parsed.success) document = parsed.data;
  } catch {
    /* The input is still being edited. */
  }
  const preview = useApiMutation(
    (input: { document: PortableAlerts; mapping: AlertTransferMapping }) =>
      api.request(alertTransfer.preview, { body: input }),
  );
  const apply = useApiMutation(
    (input: { document: PortableAlerts; mapping: AlertTransferMapping; expectedToken: string }) =>
      api.request(alertTransfer.apply, { body: input }),
    {
      invalidates: [alertRouting.list],
      onSuccess: () => {
        setConfirm(false);
        preview.reset();
      },
    },
  );
  const download = useApiMutation(async () => {
    const data = await api.request(alertTransfer.export);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const link = window.document.createElement('a');
    link.href = url;
    link.download = 'homora-alert-rules.json';
    link.click();
    URL.revokeObjectURL(url);
  });
  const change = (kind: Kind, name: string, value: string) => {
    setMapping((old) => ({
      ...old,
      [kind]: [
        ...old[kind].filter((entry) => entry.name !== name),
        ...(value ? [{ name, id: Number(value) }] : []),
      ],
    }));
    preview.reset();
    apply.reset();
  };
  const ready = preview.data?.rules.filter((rule) => rule.status === 'ready').length ?? 0;
  return (
    <section
      className="flex flex-col gap-4 rounded-lg border bg-card p-4"
      aria-labelledby="alert-transfer-title"
    >
      <h3 id="alert-transfer-title" className="font-semibold">
        {t('alertTransfer.title')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('alertTransfer.hint')}</p>
      <div>
        <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate()}>
          {t('alertTransfer.export')}
        </Button>
      </div>
      <Field>
        <FieldLabel htmlFor="alert-transfer-input">{t('alertTransfer.input')}</FieldLabel>
        <Textarea
          id="alert-transfer-input"
          value={text}
          maxLength={1000000}
          disabled={preview.isPending || apply.isPending}
          onChange={(event) => {
            setText(event.target.value);
            setMapping(emptyMapping());
            setInvalid(false);
            preview.reset();
            apply.reset();
          }}
        />
      </Field>
      {document && (
        <MappingFields
          document={document}
          mapping={mapping}
          choices={{ monitors, groups, channels }}
          change={change}
          disabled={preview.isPending || apply.isPending}
        />
      )}
      {invalid && <p role="alert">{t('alertTransfer.invalid')}</p>}
      <div>
        <Button
          variant="outline"
          disabled={preview.isPending}
          onClick={() => {
            if (!document) {
              setInvalid(true);
              return;
            }
            preview.mutate({ document, mapping });
          }}
        >
          {t('alertTransfer.preview')}
        </Button>
      </div>
      {(preview.isError || apply.isError || download.isError) && (
        <p role="alert">{t('alertTransfer.error')}</p>
      )}
      {preview.data && (
        <>
          <ul className="flex flex-col gap-1 text-sm">
            {preview.data.rules.map((rule) => (
              <li key={rule.index}>
                {t('alertTransfer.rule', { number: rule.index + 1 })}:{' '}
                {t(
                  rule.status === 'ready'
                    ? 'alertTransfer.ready'
                    : rule.status === 'missing-reference'
                      ? 'alertTransfer.missing'
                      : 'alertTransfer.conflict',
                )}
              </li>
            ))}
          </ul>
          <div>
            <Button disabled={!ready || apply.isPending} onClick={() => setConfirm(true)}>
              {t('alertTransfer.apply')}
            </Button>
          </div>
        </>
      )}
      {apply.data && (
        <p role="status">{t('alertTransfer.success', { count: apply.data.created })}</p>
      )}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('alertTransfer.confirm')}</AlertDialogTitle>
            <AlertDialogDescription>{t('alertTransfer.confirmDetails')}</AlertDialogDescription>
          </AlertDialogHeader>
          {apply.isError && <p role="alert">{t('alertTransfer.error')}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={apply.isPending}>
              {t('alertTransfer.cancel')}
            </AlertDialogCancel>
            <Button
              disabled={apply.isPending}
              onClick={() => {
                if (document && preview.data)
                  apply.mutate({ document, mapping, expectedToken: preview.data.token });
              }}
            >
              {t('alertTransfer.apply')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
