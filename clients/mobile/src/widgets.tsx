import { Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  height,
  paddingAll,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { WidgetProps } from './view';

// A widget layout is serialized and runs on its own: it can use only its props and the imported
// components, never values from this file. The refresh task passes the shared palette as props.

function ServicesLayout(props: WidgetProps) {
  'widget';
  const ink = props.palette?.ink ?? 'white';
  const muted = props.palette?.muted ?? 'gray';
  const tones = {
    available: props.palette?.ok ?? 'green',
    unavailable: props.palette?.down ?? 'red',
    unknown: muted,
  };
  return (
    <Column
      modifiers={[
        fillMaxSize(),
        background(props.palette?.card ?? 'black'),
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
      {(props.rows ?? []).map((row, index) => (
        <Row key={`${index}`} modifiers={[fillMaxWidth()]}>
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
      ))}
      {props.more ? (
        <Text color={muted} style={{ fontSize: 12 }}>
          {props.more}
        </Text>
      ) : null}
    </Column>
  );
}

function SummaryLayout(props: WidgetProps) {
  'widget';
  const ink = props.palette?.ink ?? 'white';
  const muted = props.palette?.muted ?? 'gray';
  return (
    <Column
      modifiers={[
        fillMaxSize(),
        background(props.palette?.card ?? 'black'),
        cornerRadius(24),
        paddingAll(12),
      ]}
    >
      <Text color={ink} style={{ fontSize: 28, fontWeight: 'bold' }}>
        {props.online ?? '–'}
      </Text>
      <Text color={props.palette?.ok ?? 'green'} style={{ fontSize: 13 }}>
        {`■ ${props.onlineLabel ?? 'online'}`}
      </Text>
      <Spacer modifiers={[height(8), width(1)]} />
      <Text color={props.palette?.down ?? 'red'} style={{ fontSize: 13 }}>
        {`■ ${props.offline ?? '–'} ${props.offlineLabel ?? 'offline'}`}
      </Text>
      <Text color={muted} maxLines={2} style={{ fontSize: 11 }}>
        {props.message || (props.updated ?? '')}
      </Text>
    </Column>
  );
}

function CompactLayout(props: WidgetProps) {
  'widget';
  const ink = props.palette?.ink ?? 'white';
  const muted = props.palette?.muted ?? 'gray';
  // One cell fits two short lines: the count, then what needs attention.
  const down = props.offline !== '0' && props.offline !== '–';
  return (
    <Column
      modifiers={[
        fillMaxSize(),
        background(props.palette?.card ?? 'black'),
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
          color={down ? (props.palette?.down ?? 'red') : (props.palette?.ok ?? 'green')}
          maxLines={2}
          style={{ fontSize: 11 }}
        >
          {down
            ? `■ ${props.offline} ${props.offlineLabel ?? 'offline'}`
            : `■ ${props.onlineLabel ?? 'online'}`}
        </Text>
      )}
    </Column>
  );
}

export const servicesWidget = createWidget<WidgetProps>('HomoraServices', ServicesLayout);
export const summaryWidget = createWidget<WidgetProps>('HomoraSummary', SummaryLayout);
export const compactWidget = createWidget<WidgetProps>('HomoraCompact', CompactLayout);
