import type { Ref } from 'react';
import type { ServiceInput } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { sameUrl } from '@homora/utils';
import { ServiceIcon } from '@/components/service-icon';
import { t } from '@/i18n/index';
import { suggestBrandIcon } from '@/lib/icons';
import { completeAddress } from '../service-address';
import { ServiceAliasField } from './service-alias-field';
import { ServiceFormLinks, type FormLinks } from './service-form-links';

/** Name, address, category, alias and extra addresses: what identifies a service. */
export function ServiceIdentityFields({
  value,
  set,
  nameRef,
  categories,
  others,
  savedAlias,
  links,
  badAddress,
  onBadAddress,
}: {
  value: ServiceInput;
  set: (patch: Partial<ServiceInput>) => void;
  nameRef: Ref<HTMLInputElement>;
  categories: string[];
  /** The other cards, to warn about an address that is already on the dashboard. */
  others: { name: string; url: string }[];
  savedAlias: string | null | undefined;
  links?: FormLinks;
  badAddress: boolean;
  onBadAddress: (bad: boolean) => void;
}) {
  const duplicate = others.find((other) => sameUrl(other.url, completeAddress(value.url)));
  const suggestion = value.icon ? null : suggestBrandIcon(value.name);
  return (
    <FieldGroup className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="service-name">{t('form.name')}</FieldLabel>
        <Input
          ref={nameRef}
          id="service-name"
          required
          maxLength={80}
          autoComplete="off"
          value={value.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Jellyfin"
        />
      </Field>
      <Field data-invalid={badAddress || undefined}>
        <FieldLabel htmlFor="service-url">{t('form.url')}</FieldLabel>
        <Input
          id="service-url"
          type="text"
          inputMode="url"
          required
          autoComplete="off"
          value={value.url}
          aria-invalid={badAddress || undefined}
          aria-describedby={badAddress || duplicate ? 'service-url-note' : undefined}
          onChange={(e) => {
            onBadAddress(false);
            set({ url: e.target.value });
          }}
          onBlur={() => {
            const url = completeAddress(value.url);
            if (url !== value.url) set({ url });
          }}
          placeholder="http://192.168.1.10:8096"
        />
        {badAddress ? (
          <FieldError id="service-url-note">{t('form.urlInvalid')}</FieldError>
        ) : (
          duplicate && (
            <FieldDescription id="service-url-note" className="text-warning">
              {t('form.urlDuplicate', { name: duplicate.name })}
            </FieldDescription>
          )
        )}
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel htmlFor="service-category">{t('form.category')}</FieldLabel>
        <Input
          id="service-category"
          required
          maxLength={40}
          list="categories"
          autoComplete="off"
          value={value.category}
          onChange={(e) => set({ category: e.target.value })}
          placeholder={t('form.categoryPlaceholder')}
        />
        <datalist id="categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>
      <ServiceAliasField
        value={value.alias ?? ''}
        saved={savedAlias}
        onChange={(alias) => set({ alias })}
      />
      {links && <ServiceFormLinks {...links} />}
      {suggestion && (
        <Button
          type="button"
          variant="secondary"
          className="w-fit sm:col-span-2"
          onClick={() => set({ icon: `brand:${suggestion}` })}
        >
          <ServiceIcon icon={`brand:${suggestion}`} name={value.name} />
          {t('icon.suggested', { icon: suggestion })}
        </Button>
      )}
    </FieldGroup>
  );
}

export function ServiceIconButton({
  icon,
  name,
  onClick,
}: Pick<ServiceInput, 'icon' | 'name'> & { onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      type="button"
      onClick={onClick}
      aria-label={t('form.changeIcon')}
      className="h-auto p-0 whitespace-normal font-normal hidden size-14 shrink-0 place-items-center rounded-xl border bg-secondary text-xl font-semibold transition-colors outline-none hover:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:grid"
    >
      <ServiceIcon icon={icon} name={name || '?'} />
    </Button>
  );
}
