import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';

import type { HostMapScreen } from './host-map-view';

/** While a link or a dependency is being picked: what to do next and how to stop. */
export function HostMapEditingBanner({ screen }: { screen: HostMapScreen }) {
  const { model, editing, suggestions } = screen;
  return (
    <>
      {(editing.picking !== null ||
        model.unavailable.length > 0 ||
        suggestions.status === 'error') && (
        <div className="flex flex-col gap-2 border-b bg-card px-3 py-2">
          {editing.picking !== null && (
            <Alert>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                {t('dependencies.picking', {
                  name: editing.nameOf(editing.picking),
                })}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="pointer-coarse:h-11"
                  onClick={() => editing.setPicking(null)}
                >
                  {t('dependencies.cancel')}
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {model.unavailable.length > 0 && (
            <Alert>
              <AlertDescription>{t('map.partial')}</AlertDescription>
            </Alert>
          )}
          {suggestions.status === 'error' && (
            <Alert variant="destructive">
              <AlertDescription>{t('map.unlinked.findFailed')}</AlertDescription>
            </Alert>
          )}
        </div>
      )}
    </>
  );
}
