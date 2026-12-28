import { hiddenFieldsOf } from '@/features/workspace/widgets/index';
import type { PageWidget } from '@homora/contracts';
import { CardWidgets } from '@/features/workspace/widgets/index';
import type { CardWidgetState } from '@/features/workspace/widgets/index';
import { useWidgetMonitoring } from '@/features/workspace/widgets/index';
import { WidgetErrorBoundary } from '@/features/workspace/widgets/index';
import { WidgetHost } from '@/features/workspace/widgets/index';
import { useNow } from '@/hooks/use-now';
import { getWidgetUI } from '@/lib/widget-ui';
import { tOr } from '@/i18n';
import type { TvPrivacy } from '../profiles/index';
import { widgetAccess, widgetTitle } from '../profiles/index';
import { Panel } from './parts';
import { WeatherReading } from './weather-reading';

type Props = { widget: PageWidget; privacy: TvPrivacy; reading?: CardWidgetState };

/** A widget of a page on a presentation: read-only, and only what the policy lets through. */
export function TvWidget({ widget, privacy, reading }: Props) {
  const { access } = widgetAccess(widget, privacy);
  if (widget.version !== 1) return null;
  if (access === 'reading') return <WeatherReading widget={widget} privacy={privacy} />;
  if (access !== 'shown') return null;
  return <ShownWidget widget={widget} privacy={privacy} reading={reading} />;
}

const block = (event: { preventDefault: () => void }) => event.preventDefault();

function ShownWidget({ widget, privacy, reading }: Props) {
  const now = useNow();
  const ui = getWidgetUI(widget.type);
  const config = ui?.parse(widget.config);
  const View = ui?.View;
  const monitoring = useWidgetMonitoring(
    config !== null && config !== undefined && ui?.monitoringQuery
      ? ui.monitoringQuery(config)
      : null,
  );
  if (ui?.isHidden?.(widget.config, new Date(now))) return null;
  const title = widgetTitle(widget, privacy) ?? (ui ? tOr(ui.name, ui.name) : widget.type);
  const state: CardWidgetState = reading ?? {
    widget: {
      id: widget.id,
      integrationId: widget.connectionId ?? 0,
      type: widget.type,
      name: title,
      serviceId: null,
      hiddenFields: hiddenFieldsOf(widget.config),
    },
    status: 'loading',
  };
  return (
    <Panel className="flex flex-col gap-2">
      <h2 className="truncate text-sm font-medium">{title}</h2>
      {/* A presentation opens nothing, whatever links the widget draws. */}
      <div onClickCapture={block} onAuxClickCapture={block}>
        <WidgetErrorBoundary>
          {View ? (
            config !== null &&
            config !== undefined && (
              <WidgetHost
                connectionId={widget.connectionId}
                connectionReading={
                  state.status === 'ready'
                    ? { status: 'ready', data: state.data, stale: !!state.stale }
                    : { status: state.status }
                }
                incidentReading={monitoring}
              >
                <View config={config} />
              </WidgetHost>
            )
          ) : (
            <CardWidgets
              widgets={[
                {
                  ...state,
                  widget: {
                    ...state.widget,
                    name: title,
                    hiddenFields: hiddenFieldsOf(widget.config),
                  },
                },
              ]}
            />
          )}
        </WidgetErrorBoundary>
      </div>
    </Panel>
  );
}
