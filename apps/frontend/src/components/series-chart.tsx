/**
 * Up to two series over time on one axis. A missing value breaks the line: it is unknown, not zero.
 * Pointing at the plot reads one instant; the table says the same without a pointer.
 */
import { useState, type PointerEvent } from 'react';
import { Disclosure } from '@homora/ui/disclosure';
import { cn } from '@homora/ui/lib/utils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@homora/ui/table';

export type Series = {
  name: string;
  values: readonly (number | null)[];
  /** The token it is drawn in, where the default by position would contradict the screen. */
  tone?: keyof typeof TONES;
};

type Props = {
  /** Names the plot for assistive technology. */
  label: string;
  /** Ascending instants, one for each value of each series. */
  times: readonly number[];
  from: number;
  to: number;
  series: readonly Series[];
  format: (value: number) => string;
  formatTime: (at: number) => string;
  missing: string;
  /** Adds the values as a table, where the screen does not already list them. */
  table?: { label: string; time: string };
};

const TONES = {
  info: 'text-info',
  accent: 'text-accent-text',
  ink: 'text-foreground',
  muted: 'text-muted-foreground',
} as const;

/** The second series is also dashed, so the two differ without color. */
const STYLES = [
  { tone: 'info', dash: undefined },
  { tone: 'accent', dash: '6 4' },
] as const;

const styleOf = (series: Series, index: number) => {
  const style = STYLES[index % STYLES.length]!;
  return { color: TONES[series.tone ?? style.tone], dash: style.dash };
};

/** Points drawn one by one, so that sparse series do not look continuous. */
const MARKED_POINTS = 30;

type Point = { x: number; y: number };

/** Unbroken stretches of a series. */
function runs(points: readonly (Point | null)[]) {
  const found: Point[][] = [];
  let open: Point[] | null = null;
  for (const point of points) {
    if (!point) open = null;
    else if (open) open.push(point);
    else found.push((open = [point]));
  }
  return found;
}

/** A round dot that keeps its shape in a stretched view box. */
function Dot({ point, size }: { point: Point; size: number }) {
  return (
    <line
      x1={point.x}
      y1={point.y}
      x2={point.x}
      y2={point.y}
      stroke="currentColor"
      strokeWidth={size}
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  );
}

function Plot({ props, max, active }: { props: Props; max: number; active: number | null }) {
  const { label, times, from, to, series } = props;
  const x = (at: number) => (to > from ? ((at - from) / (to - from)) * 100 : 50);
  const marked = times.length <= MARKED_POINTS;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="h-40 w-full overflow-visible"
    >
      {[0, 50, 100].map((y) => (
        <line
          key={y}
          x1="0"
          x2="100"
          y1={y}
          y2={y}
          className="text-border"
          stroke="currentColor"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {active === null ? null : (
        <line
          x1={x(times[active]!)}
          x2={x(times[active]!)}
          y1="0"
          y2="100"
          className="text-muted-foreground"
          stroke="currentColor"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {series.map((item, index) => {
        const points = item.values.map((value, position) =>
          value === null ? null : { x: x(times[position]!), y: 100 - (value / max) * 100 },
        );
        const style = styleOf(item, index);
        const pointed = active === null ? null : points[active];
        return (
          <g key={item.name} className={style.color}>
            {runs(points).map((run) =>
              run.length === 1 ? (
                <Dot key={run[0]!.x} point={run[0]!} size={5} />
              ) : (
                <polyline
                  key={run[0]!.x}
                  points={run.map((point) => `${point.x},${point.y}`).join(' ')}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray={style.dash}
                  vectorEffect="non-scaling-stroke"
                />
              ),
            )}
            {marked
              ? points.map((point) => (point ? <Dot key={point.x} point={point} size={5} /> : null))
              : null}
            {pointed ? <Dot point={pointed} size={9} /> : null}
          </g>
        );
      })}
    </svg>
  );
}

function Legend({ series }: { series: readonly Series[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm">
      {series.map((item, index) => (
        <li key={item.name} className="flex items-center gap-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 2"
            className={cn('h-0.5 w-6', styleOf(item, index).color)}
          >
            <line
              x1="0"
              x2="24"
              y1="1"
              y2="1"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray={styleOf(item, index).dash}
            />
          </svg>
          {item.name}
        </li>
      ))}
    </ul>
  );
}

function Values({ props }: { props: Props & { table: NonNullable<Props['table']> } }) {
  const { table, times, series, format, formatTime, missing } = props;
  return (
    <Disclosure label={table.label}>
      <div className="max-h-64 overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{table.time}</TableHead>
              {series.map((item) => (
                <TableHead key={item.name}>{item.name}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {times.map((at, position) => (
              <TableRow key={at}>
                <TableCell>{formatTime(at)}</TableCell>
                {series.map((item) => {
                  const value = item.values[position] ?? null;
                  return (
                    <TableCell key={item.name}>
                      {value === null ? missing : format(value)}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Disclosure>
  );
}

export function SeriesChart(props: Props) {
  const { times, from, to, series, format, formatTime, missing, table } = props;
  const [pointed, setPointed] = useState<number | null>(null);
  // The data may have been read again since the pointer last moved.
  const active = pointed !== null && pointed < times.length ? pointed : null;
  const max = Math.max(0, ...series.flatMap((item) => item.values.map((value) => value ?? 0)));
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0 || times.length === 0) return;
    const at = from + ((event.clientX - box.left) / box.width) * (to - from);
    let nearest = 0;
    for (let index = 1; index < times.length; index++)
      if (Math.abs(times[index]! - at) < Math.abs(times[nearest]! - at)) nearest = index;
    setPointed(nearest);
  };
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-2">
      {series.length > 1 ? <Legend series={series} /> : null}
      <p className="min-h-10 text-xs text-muted-foreground tabular-nums">
        {/* At rest, the range of the vertical axis; pointed at, the instant under the pointer. */}
        {active === null
          ? `${format(0)} – ${format(max)}`
          : [
              formatTime(times[active]!),
              ...series.map((item) => {
                const value = item.values[active] ?? null;
                return `${item.name}: ${value === null ? missing : format(value)}`;
              }),
            ].join(' · ')}
      </p>
      <div
        className="touch-pan-y"
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setPointed(null)}
      >
        {/* A flat line at zero still needs a scale. */}
        <Plot props={props} max={max || 1} active={active} />
      </div>
      <div aria-hidden="true" className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>{formatTime(from)}</span>
        <span>{formatTime(to)}</span>
      </div>
      {table ? <Values props={{ ...props, table }} /> : null}
    </figure>
  );
}
