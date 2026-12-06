import { Button, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  padding,
  paddingAll,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetProps } from './props';

// A widget layout is serialized and runs on its own: it can use only its props, its environment and
// the imported components, never values from this file. That is why each layout picks its palette
// itself, from the ones the refresh passes as props.
//
// A tap is a `Button` whose `target` starts with `open:`, which the patched expo-widgets turns into
// opening the app at that link (see patches/). Snapshots drawn by earlier versions carry no link.

function ServicesLayout(props: WidgetProps, environment: WidgetEnvironment) {
  'widget';
  const scheme = props.theme === 'light' || props.theme === 'dark' ? props.theme : undefined;
  const palette = props.palettes?.[scheme ?? environment?.colorScheme ?? 'dark'];
  const ink = palette?.ink ?? 'white';
  const muted = palette?.muted ?? 'gray';
  const tones = {
    available: palette?.ok ?? 'green',
    unavailable: palette?.down ?? 'red',
    unknown: muted,
  };
  const seen = new Map<string, number>();
  const rows = (props.rows ?? []).map((row) => {
    const base = row.link || `${row.name}:${row.state}:${row.tone}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { row, key: count === 1 ? base : `${base}#${count}` };
  });
  return (
    <Button modifiers={[fillMaxSize()]} {...{ target: props.link ?? 'open:homora://' }}>
      <Column
        modifiers={[
          fillMaxSize(),
          background(palette?.card ?? 'black'),
          cornerRadius(24),
          paddingAll(12),
        ]}
      >
        <Row modifiers={[fillMaxWidth()]}>
          <Text color={ink} style={{ fontSize: 16, fontWeight: 'bold' }}>
            {`${props.title ?? 'Homora'}  `}
          </Text>
          <Text color={muted} style={{ fontSize: 12 }}>
            {props.updated ?? ''}
          </Text>
        </Row>
        <Spacer modifiers={[height(8)]} />
        {props.message ? (
          <Text color={muted} style={{ fontSize: 14 }}>
            {props.message}
          </Text>
        ) : null}
        {rows.map(({ row, key }) => (
          <Button
            key={key}
            modifiers={[fillMaxWidth()]}
            {...{ target: row.link ?? 'open:homora://' }}
          >
            <Row modifiers={[fillMaxWidth(), padding(0, 2, 0, 2)]}>
              <Text color={tones[row.tone]} style={{ fontSize: 14 }}>
                {'■ '}
              </Text>
              <Text color={ink} maxLines={1} style={{ fontSize: 14 }}>
                {`${row.name} · `}
              </Text>
              <Text color={tones[row.tone]} maxLines={1} style={{ fontSize: 14 }}>
                {row.state}
              </Text>
            </Row>
          </Button>
        ))}
        {props.more ? (
          <Text color={muted} style={{ fontSize: 12 }}>
            {props.more}
          </Text>
        ) : null}
      </Column>
    </Button>
  );
}

function SummaryLayout(props: WidgetProps, environment: WidgetEnvironment) {
  'widget';
  const scheme = props.theme === 'light' || props.theme === 'dark' ? props.theme : undefined;
  const palette = props.palettes?.[scheme ?? environment?.colorScheme ?? 'dark'];
  const ink = palette?.ink ?? 'white';
  const muted = palette?.muted ?? 'gray';
  return (
    <Button modifiers={[fillMaxSize()]} {...{ target: props.link ?? 'open:homora://' }}>
      <Column
        modifiers={[
          fillMaxSize(),
          background(palette?.card ?? 'black'),
          cornerRadius(24),
          paddingAll(12),
        ]}
      >
        <Text color={ink} style={{ fontSize: 28, fontWeight: 'bold' }}>
          {props.online ?? '–'}
        </Text>
        <Text color={palette?.ok ?? 'green'} style={{ fontSize: 13 }}>
          {`■ ${props.onlineLabel ?? 'online'}`}
        </Text>
        <Spacer modifiers={[height(8), width(1)]} />
        <Text color={palette?.down ?? 'red'} style={{ fontSize: 13 }}>
          {`■ ${props.offline ?? '–'} ${props.offlineLabel ?? 'offline'}`}
        </Text>
        <Text color={muted} maxLines={2} style={{ fontSize: 11 }}>
          {props.message || (props.updated ?? '')}
        </Text>
      </Column>
    </Button>
  );
}

function CompactLayout(props: WidgetProps, environment: WidgetEnvironment) {
  'widget';
  const scheme = props.theme === 'light' || props.theme === 'dark' ? props.theme : undefined;
  const palette = props.palettes?.[scheme ?? environment?.colorScheme ?? 'dark'];
  const ink = palette?.ink ?? 'white';
  const muted = palette?.muted ?? 'gray';
  // One cell fits two short lines: the count, then what needs attention.
  const down = props.offline !== '0' && props.offline !== '–';
  return (
    <Button modifiers={[fillMaxSize()]} {...{ target: props.link ?? 'open:homora://' }}>
      <Column
        modifiers={[
          fillMaxSize(),
          background(palette?.card ?? 'black'),
          cornerRadius(20),
          paddingAll(8),
        ]}
      >
        <Text color={ink} maxLines={1} style={{ fontSize: 20, fontWeight: 'bold' }}>
          {props.online ?? '–'}
        </Text>
        {props.message ? (
          <Text color={muted} maxLines={2} style={{ fontSize: 10 }}>
            {props.message}
          </Text>
        ) : (
          <Text
            color={down ? (palette?.down ?? 'red') : (palette?.ok ?? 'green')}
            maxLines={2}
            style={{ fontSize: 11 }}
          >
            {down
              ? `■ ${props.offline} ${props.offlineLabel ?? 'offline'}`
              : `■ ${props.onlineLabel ?? 'online'}`}
          </Text>
        )}
      </Column>
    </Button>
  );
}

export const servicesWidget = createWidget<WidgetProps>('HomoraServices', ServicesLayout);
export const summaryWidget = createWidget<WidgetProps>('HomoraSummary', SummaryLayout);
export const compactWidget = createWidget<WidgetProps>('HomoraCompact', CompactLayout);
