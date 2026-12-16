import { widgetAccess } from '../profiles/index';
import { ClockFace } from './clock-face';
import { headline } from './health';
import { TvWidget } from './page-widget';
import type { ScreenProps } from './screen-props';

/** A clock across the room, one sentence of health, and the calendar and weather if configured. */
export function AmbientScreen({ view, profile, stale, widgets }: ScreenProps) {
  const extras = ['calendar', 'weather'].flatMap(
    (type) =>
      widgets.find(
        (widget) =>
          widget.type === type && widgetAccess(widget, profile.privacy).access !== 'hidden',
      ) ?? [],
  );
  return (
    // The stage lays screens out in columns; a clock belongs in the middle of all of them.
    <div className="flex flex-col items-center gap-6 py-[6vmin] text-center [column-span:all]">
      <ClockFace />
      <p className="text-xl text-muted-foreground">{headline(view, stale)}</p>
      {extras.length > 0 && (
        <div className="flex flex-wrap items-start justify-center gap-4">
          {extras.map((widget) => (
            <div key={widget.id} className="w-80 text-left">
              <TvWidget widget={widget} privacy={profile.privacy} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
