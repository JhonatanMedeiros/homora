import { useState, type RefObject } from 'react';
import { Activity, Clock, FastForward, Pause, Play, ShieldAlert, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import type { PlaygroundController } from '../engine/controller';
import type { SimulatedEventKind } from '../engine/monitoring-sim';
import { pt } from '../i18n';

export function SimulateMonitorDialog({
  open,
  onOpenChange,
  controller,
  clockPaused,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  controller: PlaygroundController;
  clockPaused: boolean;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const services = controller.store.getState().services;
  const [selectedId, setSelectedId] = useState<number>(services[0]?.id ?? 0);
  const effectiveId = services.some((s) => s.id === selectedId)
    ? selectedId
    : (services[0]?.id ?? 0);

  const trigger = async (kind: SimulatedEventKind) => {
    if (!effectiveId) return;
    const result = await controller.simulateEvent(effectiveId, kind);
    if (!result) return;
    const messageKey =
      kind === 'failure'
        ? 'pg.simulateDoneFail'
        : kind === 'slowdown'
          ? 'pg.simulateDoneSlow'
          : 'pg.simulateDoneRecover';
    toast.success(pt(messageKey, { name: result.serviceName }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg"
        onCloseAutoFocus={(event) => {
          if (returnFocusRef?.current) {
            event.preventDefault();
            returnFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{pt('pg.simulateTitle')}</DialogTitle>
          <DialogDescription>{pt('pg.simulateHint')}</DialogDescription>
        </DialogHeader>

        {services.length === 0 ? (
          <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
            {pt('pg.simulateNoServices')}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pg-sim-service" className="text-sm font-medium text-foreground">
                {pt('pg.simulateService')}
              </label>
              <FormSelect
                id="pg-sim-service"
                aria-label={pt('pg.simulateService')}
                value={String(effectiveId)}
                onChange={(event) => setSelectedId(Number(event.target.value))}
              >
                {services.map((service) => (
                  <FormSelectOption key={service.id} value={String(service.id)}>
                    {service.name} ({service.category})
                  </FormSelectOption>
                ))}
              </FormSelect>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="destructive"
                className="pointer-coarse:min-h-11"
                onClick={() => void trigger('failure')}
              >
                <ShieldAlert aria-hidden="true" />
                {pt('pg.simulateFail')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="pointer-coarse:min-h-11"
                onClick={() => void trigger('slowdown')}
              >
                <TrendingUp aria-hidden="true" />
                {pt('pg.simulateSlow')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="pointer-coarse:min-h-11"
                onClick={() => void trigger('recovery')}
              >
                <Activity aria-hidden="true" />
                {pt('pg.simulateRecover')}
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock aria-hidden="true" className="size-3.5" />
            {clockPaused ? pt('pg.simulateClockPaused') : pt('pg.simulateClockRunning')}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="pointer-coarse:min-h-11"
              onClick={() => controller.setClockPaused(!clockPaused)}
            >
              {clockPaused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
              {clockPaused ? pt('pg.simulateClockResume') : pt('pg.simulateClockPause')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="pointer-coarse:min-h-11"
              onClick={() => void controller.advanceClock()}
            >
              <FastForward aria-hidden="true" />
              {pt('pg.simulateClockStep')}
            </Button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">{pt('pg.limitMonitoring')}</p>
      </DialogContent>
    </Dialog>
  );
}
