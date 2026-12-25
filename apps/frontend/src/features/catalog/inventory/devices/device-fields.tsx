/** What a device adds to its record, shared by the dialog that registers it and the one that edits it. */
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Textarea } from '@homora/ui/textarea';
import { useId } from 'react';
import { DEVICE_LIMITS } from '@homora/shared';
import { t } from '@/i18n';
import { TagInput } from '../../tag-input';
import { invalidMac, type DeviceDraft, type SetDraft } from './device-draft';
import { HostField } from './host-field';
import { IconField } from './icon-field';
import { LinkTypeField } from './link-type-field';

export function ProfileFields({
  draft,
  set,
  uid,
  host,
}: {
  draft: DeviceDraft;
  set: SetDraft;
  uid?: string;
  host?: { uid: string; name: string } | null;
}) {
  const id = useId();
  const wrong = invalidMac(draft);
  return (
    <FieldGroup>
      <IconField name={draft.name} value={draft.icon} onChange={(icon) => set('icon', icon)} />
      <Field>
        <FieldLabel htmlFor={`${id}-tags`}>{t('netdev.tags')}</FieldLabel>
        <TagInput id={`${id}-tags`} value={draft.tags} onChange={(tags) => set('tags', tags)} />
      </Field>
      <LinkTypeField value={draft.linkType} onChange={(linkType) => set('linkType', linkType)} />
      <Field>
        <FieldLabel htmlFor={`${id}-macs`}>{t('netdev.macs')}</FieldLabel>
        <Textarea
          id={`${id}-macs`}
          rows={2}
          className="font-mono"
          aria-invalid={wrong !== null}
          aria-describedby={`${id}-macs-hint`}
          value={draft.macs}
          onChange={(event) => set('macs', event.target.value)}
        />
        <FieldDescription id={`${id}-macs-hint`}>
          {wrong === null
            ? t('netdev.macsHint', { limit: DEVICE_LIMITS.macs })
            : t('netdev.macsInvalid', { value: wrong })}
        </FieldDescription>
      </Field>
      <HostField
        value={draft.hostUid}
        uid={uid}
        current={host}
        onChange={(hostUid) => set('hostUid', hostUid)}
      />
    </FieldGroup>
  );
}
