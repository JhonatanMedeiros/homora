import { Alert, AlertDescription } from '@homora/ui/alert';
import { Field, FieldContent, FieldDescription, FieldLabel } from '@homora/ui/field';
import { Switch } from '@homora/ui/switch';
import { t } from '@/i18n';
import { useLocalContainerState } from '@/hooks/use-local-container-state';

/** The opt-in for this host's container state; shown only when Docker access is configured. */
export function LocalContainerState() {
  const { enabled, busy, failed, change } = useLocalContainerState();
  if (enabled === null && !failed) return null;
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      {enabled !== null && (
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="docker-state-local">{t('dockerState.local')}</FieldLabel>
            <FieldDescription>{t('dockerState.localHint')}</FieldDescription>
          </FieldContent>
          <Switch
            id="docker-state-local"
            checked={enabled}
            disabled={busy}
            onCheckedChange={(value) => void change(value)}
          />
        </Field>
      )}
      {failed && (
        <Alert variant="destructive">
          <AlertDescription>{t('dockerState.failed')}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
