/** What a device adds to its record, shared by the dialog that registers it and the one that edits it. */
import { Field, FieldGroup, FieldLabel } from '@homora/ui/field';
import { useId } from 'react';
import { t } from '@/i18n';
import { TagInput } from '../../tag-input';
import { invalidMac, type DeviceDraft, type SetDraft } from './device-draft';
import { HostField } from './host-field';
import { IconField } from './icon-field';
import { LinkTypeField } from './link-type-field';
import { MacField } from './mac-field';
import { TypeField } from './type-field';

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
  return (
    <FieldGroup>
      <TypeField value={draft.deviceType} onChange={(type) => set('deviceType', type)} />
      <IconField name={draft.name} value={draft.icon} onChange={(icon) => set('icon', icon)} />
      <Field>
        <FieldLabel htmlFor={`${id}-tags`}>{t('netdev.tags')}</FieldLabel>
        <TagInput id={`${id}-tags`} value={draft.tags} onChange={(tags) => set('tags', tags)} />
      </Field>
      <LinkTypeField value={draft.linkType} onChange={(linkType) => set('linkType', linkType)} />
      <MacField
        value={draft.macs}
        wrong={invalidMac(draft)}
        onChange={(macs) => set('macs', macs)}
      />
      <HostField
        value={draft.hostUid}
        uid={uid}
        current={host}
        onChange={(hostUid) => set('hostUid', hostUid)}
      />
    </FieldGroup>
  );
}
