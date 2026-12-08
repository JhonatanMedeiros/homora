import { enUS, ptBR } from 'date-fns/locale';
import { Calendar } from '@homora/ui/calendar';
import { type CountdownConfig } from '../../../countdown.js';
import { useWidgetHost } from '../../../ui/host.js';

export function EventCalendar({
  config,
  setConfig,
}: {
  config: CountdownConfig;
  setConfig: (patch: Partial<CountdownConfig>) => void;
}) {
  const { locale } = useWidgetHost();
  const selected = config.localDateTime
    ? new Date(`${config.localDateTime.slice(0, 10)}T12:00:00`)
    : undefined;
  return (
    <Calendar
      mode="single"
      locale={locale === 'pt-BR' ? ptBR : enUS}
      selected={selected}
      defaultMonth={selected}
      onSelect={(date) => {
        if (!date) return;
        const day = `${date.getFullYear().toString().padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
        setConfig({ localDateTime: `${day}T${config.localDateTime.slice(11) || '00:00'}` });
      }}
    />
  );
}
