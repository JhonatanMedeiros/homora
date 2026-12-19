import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { maintenance } from '@homora/contracts';
import type { Service } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { api } from '@/lib/api-client';
import { invalidate } from '@/lib/server-state';
import { t, type MessageKey } from '@/i18n/index';

type PresetId = '30m' | 'tonight' | 'sunday';

function computeRange(id: PresetId, now: number): { startsAt: number; endsAt: number } {
  if (id === '30m') return { startsAt: now, endsAt: now + 30 * 60_000 };
  const date = new Date(now);
  if (id === 'tonight') {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 2, 0, 0, 0);
    if (start.getTime() <= now) start.setDate(start.getDate() + 1);
    return { startsAt: start.getTime(), endsAt: start.getTime() + 60 * 60_000 };
  }
  const daysUntilSunday = (7 - date.getDay()) % 7 || 7;
  const start = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + daysUntilSunday,
    3,
    0,
    0,
    0,
  );
  return { startsAt: start.getTime(), endsAt: start.getTime() + 2 * 60 * 60_000 };
}

const PRESETS: { id: PresetId; label: MessageKey }[] = [
  { id: '30m', label: 'maintview.quick30m' },
  { id: 'tonight', label: 'maintview.quickTonight' },
  { id: 'sunday', label: 'maintview.quickSunday' },
];

/** One-click maintenance presets for a selected service. */
export function MaintenanceQuickPresets({
  service,
  onScheduled,
}: {
  service: Service;
  onScheduled: () => void;
}) {
  const [busyId, setBusyId] = useState<PresetId | null>(null);

  async function apply(id: PresetId, label: MessageKey) {
    setBusyId(id);
    try {
      // oxlint-disable-next-line react/purity -- the preview uses the clock at render time
      const range = computeRange(id, Date.now());
      await api.request(maintenance.create, {
        params: { id: service.id },
        body: { ...range, note: t(label) },
      });
      void invalidate(maintenance.list);
      toast.success(t('maintview.quickSaved', { name: service.name }));
      onScheduled();
    } catch {
      toast.error(t('maintview.quickError'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      data-homora="maintenance-quick-presets"
      className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3"
    >
      <span className="text-xs text-muted-foreground">{t('maintview.quickLabel')}:</span>
      {PRESETS.map((preset) => (
        <Button
          key={preset.id}
          type="button"
          variant="outline"
          size="sm"
          disabled={busyId !== null}
          onClick={() => void apply(preset.id, preset.label)}
          className="h-8 text-xs"
        >
          {busyId === preset.id && <LoaderCircle className="size-3.5 animate-spin" />}
          {t(preset.label)}
        </Button>
      ))}
    </div>
  );
}
