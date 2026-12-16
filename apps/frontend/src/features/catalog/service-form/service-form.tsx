import { useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import type { HostLink, ServiceInput } from '@homora/shared';
import { completeAddress, isServiceAddress } from '../service-address';
import { FormError } from '@/components/form-error';
import type { FormMonitoring } from './service-form-monitoring';
import type { FormLinks } from './service-form-links';
import { ServiceFormFooter } from './service-form-footer';
import { ServiceFormSections } from './service-form-sections';
import { ServiceIdentityFields } from './service-identity-fields';
import type { Section } from './service-form-summary';
import { ServiceIcon } from '@/components/service-icon';
import { DependencyPicker } from '@/features/topology/dependency-picker';
import type { HostConnection, HostInventories } from '@/features/topology/hosts';
import { t } from '@/i18n/index';

/** Host inventory data for the "Runs on" section; omitted when the form is used without hosts. */
export type FormHosts = {
  value: HostLink | null;
  onChange: (value: HostLink | null) => void;
  connections: HostConnection[];
  connectionsLoaded: boolean;
  inventories: HostInventories;
  onReload: (connectionId: number, refresh?: boolean) => void;
};

/** Manual dependencies for the form; omitted when the form is used without them. */
export type FormDependencies = React.ComponentProps<typeof DependencyPicker>;

export type { FormMonitoring, FormLinks };

type Props = {
  hosts?: FormHosts;
  monitoring?: FormMonitoring;
  tags?: { value: string[]; onChange: (tags: string[]) => void };
  dependencies?: FormDependencies;
  /** Extra addresses (the "Links" menu of the card); omitted when the form is used without them. */
  links?: FormLinks;
  editing: boolean;
  value: ServiceInput;
  categories: string[];
  /** The other cards, to warn about an address that is already on the dashboard. */
  others?: { name: string; url: string }[];
  /** The section open when the form appears, for shortcuts that lead to one setting. */
  initialSection?: Section;
  error: string;
  saving: boolean;
  nameRef: React.Ref<HTMLInputElement>;
  isPublic: boolean;
  onPublicChange: (value: boolean) => void;
  onChange: (value: ServiceInput) => void;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
};

const noOthers: NonNullable<Props['others']> = [];

export function ServiceForm({
  hosts,
  monitoring,
  tags,
  dependencies,
  links,
  editing,
  value,
  categories,
  others = noOthers,
  initialSection = 'look',
  error,
  saving,
  nameRef,
  isPublic,
  onPublicChange,
  onChange,
  onSubmit,
  onCancel,
}: Props) {
  const [savedAlias] = useState(() => (editing ? value.alias : null));
  const set = (patch: Partial<ServiceInput>) => onChange({ ...value, ...patch });
  const [open, setOpen] = useState<Section | ''>(initialSection);
  const [badAddress, setBadAddress] = useState(false);
  /** Completes the address first, so the request carries what the field then shows. */
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const url = completeAddress(value.url);
    if (!isServiceAddress(url)) {
      setBadAddress(true);
      document.querySelector<HTMLElement>('#service-url')?.focus();
      return;
    }
    if (url !== value.url) flushSync(() => set({ url }));
    onSubmit(event);
  };
  /** Opens the section holding a field the browser reports as invalid, so the message is seen. */
  const revealInvalid = (event: React.FormEvent) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('[data-section]')?.dataset
      .section as Section | undefined;
    // Flushed so the field is visible when the browser tries to focus it.
    if (id && id !== open) flushSync(() => setOpen(id));
  };
  /** The tile opens the icon field, since choosing an icon lives with the appearance. */
  const changeIcon = () => {
    flushSync(() => setOpen('look'));
    document.querySelector<HTMLElement>('#service-icon')?.focus();
  };
  return (
    <form
      aria-label={editing ? t('form.editTitle') : t('form.newTitle')}
      onSubmit={submit}
      onInvalidCapture={revealInvalid}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-4">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={changeIcon}
            aria-label={t('form.changeIcon')}
            className="hidden size-14 shrink-0 place-items-center rounded-xl border bg-secondary text-xl font-semibold transition-colors outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:grid"
          >
            <ServiceIcon icon={value.icon} name={value.name || '?'} />
          </button>
          <ServiceIdentityFields
            value={value}
            set={set}
            nameRef={nameRef}
            categories={categories}
            others={others}
            savedAlias={savedAlias}
            links={links}
            badAddress={badAddress}
            onBadAddress={setBadAddress}
          />
        </div>
        <ServiceFormSections
          value={value}
          onChange={onChange}
          isPublic={isPublic}
          onPublicChange={onPublicChange}
          monitoring={monitoring}
          tags={tags}
          hosts={hosts}
          dependencies={dependencies}
          open={open}
          onOpenChange={setOpen}
        />
      </div>
      {error && (
        <div className="shrink-0 border-t px-6 pt-3">
          <FormError>{error}</FormError>
        </div>
      )}
      <ServiceFormFooter editing={editing} saving={saving} onCancel={onCancel} />
    </form>
  );
}
