import { useEffect, useRef, useState } from 'react';
import { Button } from '@homora/ui/button';
import { maintenance, type MaintenanceFollowed as Followed } from '@homora/contracts';
import { formatDateTime, t } from '@/i18n/index';
import { api } from '@/lib/api-client';

/** Opt-in follow-up of the services recorded as depending on the window's monitor. */
export function MaintenanceFollowed({
  serviceId,
  windowId,
}: {
  serviceId: number;
  windowId: number;
}) {
  const [value, setValue] = useState<Followed | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error' | 'ready'>('idle');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function load() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState('loading');
    setValue(null);
    try {
      const result = await api.request(maintenance.followed, {
        params: { id: serviceId, windowId },
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setValue(result);
        setState('ready');
      }
    } catch {
      if (!controller.signal.aborted) setState('error');
    }
  }
  return (
    <div className="flex basis-full flex-col items-start gap-2 text-sm">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={state === 'loading'}
        onClick={() => void load()}
      >
        {t('maintenanceFollowed.open')}
      </Button>
      {state === 'loading' && <p role="status">{t('common.loading')}</p>}
      {state === 'error' && <p role="alert">{t('maintenanceFollowed.error')}</p>}
      {value && (
        <>
          <p className="text-xs text-muted-foreground">{t('maintenanceFollowed.hypothesis')}</p>
          {value.items.length === 0 ? (
            <p>{t('maintenanceFollowed.empty')}</p>
          ) : (
            <ul className="flex w-full flex-col gap-2">
              {value.items.map((item) => (
                <li key={item.id} className="flex flex-col gap-0.5 rounded-md border p-2">
                  <span className="font-medium break-words">{item.name}</span>
                  <span>{t(`maintenanceFollowed.state.${item.state}`)}</span>
                  <span className="text-xs text-muted-foreground">
                    {item.baseline
                      ? t('maintenanceFollowed.baseline', {
                          status: t(`maintenanceFollowed.status.${item.baseline.status}`),
                          time: formatDateTime(Date.parse(item.baseline.observedAt)),
                        })
                      : t('maintenanceFollowed.noBaseline')}
                  </span>
                  {item.first && (
                    <span className="text-xs text-muted-foreground">
                      {t('maintenanceFollowed.first', {
                        status: t(`maintenanceFollowed.status.${item.first.status}`),
                        time: formatDateTime(Date.parse(item.first.observedAt)),
                      })}
                    </span>
                  )}
                  {item.dueBy && (
                    <span className="text-xs text-muted-foreground">
                      {t('maintenanceFollowed.dueBy', {
                        time: formatDateTime(Date.parse(item.dueBy)),
                      })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {value.truncated && (
            <p className="text-xs text-muted-foreground">{t('maintenanceFollowed.truncated')}</p>
          )}
        </>
      )}
    </div>
  );
}
