import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { SERVICE_LINKS_MAX } from '@homora/shared';
import { Collapsible, CollapsibleContent } from '@homora/ui/collapsible';
import { FieldDescription } from '@homora/ui/field';
import type { LinkTypesApi } from '../use-link-types';
import { emptyLinkDraft, type LinkDraft } from '@/lib/service-links';
import { t } from '@/i18n/index';
import { ServiceLinkRow, ServiceLinksFooter, ServiceLinksTrigger } from '../service-link-parts';

/** Extra addresses of the service being edited, as the form holds them. */
export type FormLinks = {
  value: LinkDraft[];
  onChange: (value: LinkDraft[]) => void;
  types: LinkTypesApi;
};

/**
 * "Other addresses" under the main URL: the same service reached another way, such as the LAN IP
 * when the domain is down. Closed and empty for a new service; open when there are addresses.
 * Changes are saved with the form. The main URL above stays the one the card opens.
 */
export function ServiceFormLinks({ value, onChange, types }: FormLinks) {
  const [open, setOpen] = useState(value.length > 0);
  /** The row whose address field should be focused once it is on the page. */
  const pendingFocus = useRef<string | null>(null);
  const count = value.length;
  const full = count >= SERVICE_LINKS_MAX;

  const patch = (key: string, next: Partial<LinkDraft>) =>
    onChange(value.map((item) => (item.key === key ? { ...item, ...next } : item)));
  const move = (from: number, by: number) => {
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(from + by, 0, item);
    onChange(next);
  };
  const add = () => {
    if (full) return;
    const draft = emptyLinkDraft();
    pendingFocus.current = draft.key;
    onChange([...value, draft]);
  };

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="sm:col-span-2"
      // A native validation error inside a closed block would be invisible: open it first.
      onInvalidCapture={() => {
        if (!open) flushSync(() => setOpen(true));
      }}
    >
      <ServiceLinksTrigger open={open} count={count} />
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
        <div className="flex flex-col gap-3 pt-3">
          <FieldDescription>{t('links.hint')}</FieldDescription>
          {count === 0 ? (
            <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              {t('links.none')}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {value.map((link, index) => (
                <ServiceLinkRow
                  key={link.key}
                  link={link}
                  index={index}
                  last={index === count - 1}
                  types={types}
                  claimFocus={() => {
                    if (pendingFocus.current !== link.key) return false;
                    pendingFocus.current = null;
                    return true;
                  }}
                  onPatch={(next) => patch(link.key, next)}
                  onMove={(by) => move(index, by)}
                  onRemove={() => onChange(value.filter((item) => item.key !== link.key))}
                />
              ))}
            </ul>
          )}
          <ServiceLinksFooter count={count} full={full} onAdd={add} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
