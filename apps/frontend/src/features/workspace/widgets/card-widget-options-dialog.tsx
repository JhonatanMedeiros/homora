import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { integrations } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import {
  ConnectionWidgetOptions,
  type IntegrationWidget,
} from '@/features/integrations/connections/index';
import { t } from '@/i18n';
import { api } from '@/lib/api-client';
import { reloadCardWidgets } from './use-card-widgets';

/** What one widget of a card shows, opened from the card itself. */
export function CardWidgetOptionsDialog({
  widget,
  onClose,
  onCloseAutoFocus,
}: {
  widget: IntegrationWidget;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const [hidden, setHidden] = useState(widget.hiddenFields);
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.request(integrations.updateWidget, {
        params: { id: widget.id },
        body: { hiddenFields: hidden },
      });
      reloadCardWidgets();
      toast.success(t('widgets.updated'));
      onClose();
    } catch {
      toast.error(t('widgets.updateFailed'));
      setBusy(false);
    }
  }
  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      onCloseAutoFocus={onCloseAutoFocus}
      title={t('shownFields.configure', { name: widget.name })}
    >
      <form
        className="flex min-h-0 flex-col gap-4 overflow-y-auto"
        onSubmit={(event) => void save(event)}
      >
        <ConnectionWidgetOptions
          connectionId={widget.integrationId}
          type={widget.type}
          hidden={hidden}
          onChange={setHidden}
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={busy}>
            {busy && <Spinner data-icon="inline-start" />}
            {t('widgets.save')}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
