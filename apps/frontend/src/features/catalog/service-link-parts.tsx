import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { LINK_NAME_MAX, LINK_URL_MAX, SERVICE_LINKS_MAX, type OpenTarget } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { CollapsibleTrigger } from '@homora/ui/collapsible';
import { Input } from '@homora/ui/input';
import { cn } from '@homora/ui/lib/utils';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n';
import type { LinkDraft } from '@/lib/service-links';
import { LinkTypePicker } from './link-type-picker';
import type { LinkTypesApi } from './use-link-types';

const OPEN_VALUES: readonly OpenTarget[] = ['new-tab', 'same-tab'];

/** The button that opens and closes the other addresses, with how many there are. */
export function ServiceLinksTrigger({ open, count }: { open: boolean; count: number }) {
  return (
    <CollapsibleTrigger asChild>
      <Button type="button" variant="outline" className="w-full justify-between">
        <span>{count > 0 ? t('links.sectionCount', { count }) : t('links.section')}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn('transition-transform', open && 'rotate-180')}
        />
      </Button>
    </CollapsibleTrigger>
  );
}

/** One extra address: its type, name, the address itself and how it opens. */
export function ServiceLinkRow({
  link,
  index,
  last,
  types,
  claimFocus,
  onPatch,
  onMove,
  onRemove,
}: {
  link: LinkDraft;
  index: number;
  last: boolean;
  types: LinkTypesApi;
  /** True once, for the row whose address field should take focus as it appears. */
  claimFocus: () => boolean;
  onPatch: (next: Partial<LinkDraft>) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border bg-card/50 p-3">
      <div className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[10rem_1fr_auto]">
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <LinkTypePicker
            index={index}
            value={link.typeId}
            api={types}
            onChange={(typeId) => onPatch({ typeId })}
          />
        </div>
        <Input
          aria-label={t('links.name', { n: index + 1 })}
          maxLength={LINK_NAME_MAX}
          autoComplete="off"
          value={link.name}
          placeholder={t('links.namePlaceholder', {
            default: types.types.find((type) => type.id === link.typeId)?.name ?? 'host',
          })}
          onChange={(event) => onPatch({ name: event.target.value })}
        />
        <span className="flex items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={index === 0}
            aria-label={t('links.moveUp', { n: index + 1 })}
            onClick={() => onMove(-1)}
          >
            <ArrowUp />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={last}
            aria-label={t('links.moveDown', { n: index + 1 })}
            onClick={() => onMove(1)}
          >
            <ArrowDown />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('links.remove', { n: index + 1 })}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </span>
      </div>
      <Input
        ref={(element) => {
          if (element && claimFocus()) element.focus();
        }}
        type="url"
        inputMode="url"
        required
        maxLength={LINK_URL_MAX}
        autoComplete="off"
        aria-label={t('links.url', { n: index + 1 })}
        value={link.url}
        placeholder="http://192.168.1.10:8096"
        onChange={(event) => onPatch({ url: event.target.value })}
      />
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>{t('links.openIn')}</span>
        <FormSelect
          aria-label={t('links.openIn')}
          className="h-8 w-auto min-w-40"
          value={link.openTarget ?? ''}
          onChange={(event) =>
            onPatch({
              openTarget: OPEN_VALUES.find((target) => target === event.target.value) ?? null,
            })
          }
        >
          <FormSelectOption value="">{t('links.openDefault')}</FormSelectOption>
          <FormSelectOption value="new-tab">{t('links.openNew')}</FormSelectOption>
          <FormSelectOption value="same-tab">{t('links.openSame')}</FormSelectOption>
        </FormSelect>
      </div>
    </li>
  );
}

/** The button that adds an address, and how many of the allowed ones are used. */
export function ServiceLinksFooter({
  count,
  full,
  onAdd,
}: {
  count: number;
  full: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" size="sm" disabled={full} onClick={onAdd}>
        <Plus />
        {t('links.add')}
      </Button>
      <span className="text-xs text-muted-foreground">
        {full
          ? t('links.limit', { max: SERVICE_LINKS_MAX })
          : t('links.count', { count, max: SERVICE_LINKS_MAX })}
      </span>
    </div>
  );
}
