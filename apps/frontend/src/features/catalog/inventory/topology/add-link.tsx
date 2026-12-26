/** The forms that record a link: between records, from the internet, into a segment, or naming an
 * access point. */
import { dependencies, networkTopologyRoutes, type Topology } from '@homora/contracts';
import type { TopologyLinkInput, TopologyNode } from '@homora/contracts';
import { TOPOLOGY_MEDIA, type TopologyMedium } from '@homora/shared';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { t } from '@/i18n';
import { FormDialog, FormModal } from '../form-dialog';
import type { FieldSpec, FieldValues } from '../record-fields';
import { useChoices } from '../use-choices';
import { useFocusHeadingWhenGone } from './use-focus-heading';

const create = (body: TopologyLinkInput) => api.request(networkTopologyRoutes.createLink, { body });

const choose = (options: { value: string; label: string }[]) => [
  { value: '', label: t('topo.choose') },
  ...options,
];

const select = (name: string, label: string, options: FieldSpec['options']): FieldSpec => ({
  name,
  label,
  type: 'select',
  required: true,
  options,
});

function useEquipmentOptions() {
  return useChoices()
    .filter((item) => item.kind === 'equipment')
    .map((item) => ({ value: item.uid, label: item.name }));
}

const note = (): FieldSpec => ({ name: 'label', label: t('topo.label'), maxLength: 120 });

function AddDialog({
  title = t('topo.add'),
  description = t('topo.addHint'),
  fields,
  initial,
  submit,
}: {
  title?: string;
  description?: string;
  fields: readonly FieldSpec[];
  initial: FieldValues;
  submit: (values: FieldValues) => Promise<unknown>;
}) {
  return (
    <FormDialog
      trigger={title}
      title={title}
      description={description}
      size="default"
      fields={fields}
      initial={initial}
      submitLabel={t('topo.save')}
      success={t('topo.added')}
      submit={submit}
    />
  );
}

function usePhysicalLinkForm(from: string) {
  const equipment = useEquipmentOptions();
  return {
    fields: [
      select('from', t('topo.from'), choose(equipment)),
      select('to', t('topo.to'), choose(equipment)),
      select(
        'medium',
        t('topo.medium'),
        TOPOLOGY_MEDIA.map((value) => ({ value, label: t(`topo.medium.${value}`) })),
      ),
      note(),
    ],
    initial: { from, to: '', medium: 'cable', label: '' },
    submit: (values: FieldValues) =>
      create({
        fromUid: values.from!,
        to: { type: 'device', uid: values.to!, medium: values.medium as TopologyMedium },
        label: values.label!,
      }),
  };
}

export function AddPhysicalLink() {
  return <AddDialog {...usePhysicalLinkForm('')} />;
}

/** The same form, opened from a node, which is then where the link starts. */
export function AddPhysicalLinkFrom({
  uid,
  onClose,
  onCloseAutoFocus,
}: {
  uid: string;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return (
    <FormModal
      {...usePhysicalLinkForm(uid)}
      open
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
      title={t('topo.add')}
      description={t('topo.addHint')}
      submitLabel={t('topo.save')}
      success={t('topo.added')}
    />
  );
}

/** Says where the internet enters; nothing reports it, so only a person can. */
export function AddInternetLink({ data }: { data: Topology }) {
  const taken = new Set(data.links.filter((link) => link.kind === 'internet').map((l) => l.from));
  const held = new Set(data.nodes.filter((node) => taken.has(node.id)).map((node) => node.uid));
  const equipment = useEquipmentOptions().filter((option) => !held.has(option.value));
  return (
    <AddDialog
      title={t('topo.internet.add')}
      description={t('topo.internet.addHint')}
      fields={[select('from', t('topo.internet.at'), choose(equipment)), note()]}
      initial={{ from: '', label: '' }}
      submit={(values) =>
        create({ fromUid: values.from!, to: { type: 'internet' }, label: values.label! })
      }
    />
  );
}

export function AddSegmentLink({ data }: { data: Topology }) {
  const equipment = useEquipmentOptions();
  const segments = data.nodes
    .filter((node) => node.kind === 'subnet' || node.kind === 'vlan')
    .map((node) => ({
      value: `${node.kind}:${node.uid!}`,
      label: `${node.name} (${node.detail!})`,
    }));
  if (segments.length === 0) return null;
  return (
    <AddDialog
      fields={[
        select('from', t('topo.from'), choose(equipment)),
        select('segment', t('topo.segment'), choose(segments)),
        note(),
      ]}
      initial={{ from: '', segment: '', label: '' }}
      submit={(values) => {
        const [type, uid] = values.segment!.split(':');
        return create({
          fromUid: values.from!,
          to: { type: type as 'subnet' | 'vlan', uid: uid! },
          label: values.label!,
        });
      }}
    />
  );
}

export function IdentifyAccessPoint({ node }: { node: TopologyNode }) {
  const equipment = useEquipmentOptions();
  const [point] = node.accessPoints;
  // Once named, the access point is that record, and this button goes with it.
  const removing = useFocusHeadingWhenGone();
  return (
    <FormDialog
      trigger={t('topo.identify')}
      triggerLabel={t('topo.identifyNamed', { name: node.name })}
      title={t('topo.identify')}
      description={t('topo.identifyHint')}
      fields={[select('device', t('topo.kind.device'), choose(equipment))]}
      initial={{ device: '' }}
      submitLabel={t('topo.save')}
      success={t('topo.added')}
      submit={(values) =>
        removing(() =>
          create({
            fromUid: values.device!,
            to: { type: 'access-point', connectionId: point!.connectionId, key: point!.key },
            label: '',
          }),
        )
      }
    />
  );
}

export function AddDependency({ data }: { data: Topology }) {
  const services = data.nodes
    .filter((node) => node.kind === 'service' && node.serviceId !== null)
    .map((node) => ({ value: String(node.serviceId), label: node.name }));
  if (services.length < 2) return null;
  return (
    <FormDialog
      trigger={t('topo.depend')}
      title={t('topo.depend')}
      variant="default"
      size="default"
      fields={[
        select('service', t('topo.dependService'), choose(services)),
        select('on', t('topo.dependOn'), choose(services)),
      ]}
      initial={{ service: '', on: '' }}
      submitLabel={t('topo.save')}
      success={t('topo.dependAdded')}
      submit={async (values) => {
        await api.request(dependencies.add, {
          params: { id: Number(values.service) },
          body: { dependsOnId: Number(values.on) },
        });
        await invalidate(dependencies.list);
      }}
    />
  );
}
