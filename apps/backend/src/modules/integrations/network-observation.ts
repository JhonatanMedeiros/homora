import { periodicEvidenceFreshness } from '@homora/shared';
import { z } from 'zod';

const count = z.number().int().nonnegative();
const positiveInteger = z.number().int().positive();
const nonnegative = z.number().nonnegative();
const observation = z.strictObject({
  connectionId: positiveInteger,
  generation: count,
  observedAt: count,
  coverage: z.enum(['complete', 'partial']),
  measurement: z.discriminatedUnion('metric', [
    z.strictObject({
      metric: z.literal('clients'),
      unit: z.literal('count'),
      value: count,
    }),
    z.strictObject({
      metric: z.literal('wan'),
      unit: z.literal('bit/s'),
      direction: z.enum(['download', 'upload']),
      windowMs: positiveInteger,
      value: nonnegative,
    }),
    z.strictObject({
      metric: z.literal('speedTest'),
      unit: z.literal('bit/s'),
      direction: z.enum(['download', 'upload']),
      value: nonnegative,
    }),
    z.strictObject({
      metric: z.literal('ping'),
      unit: z.literal('ms'),
      value: nonnegative,
    }),
    z.strictObject({
      metric: z.literal('signal'),
      unit: z.literal('dBm'),
      clientId: positiveInteger,
      value: z.number().nonpositive(),
    }),
    z.strictObject({
      metric: z.literal('clientTraffic'),
      unit: z.literal('bytes'),
      clientId: positiveInteger,
      direction: z.enum(['download', 'upload']),
      windowMs: positiveInteger,
      value: count,
    }),
  ]),
});

type Observation = z.infer<typeof observation>;
type Metric = Observation['measurement']['metric'];

/** Server-owned policy. An adapter cannot grant a capability or consent. */
export type NetworkSource = {
  connectionId: number;
  generation: number;
  intervalSeconds: Partial<Record<Metric, number>>;
  individualCollection?: boolean;
};

/** Validate a normalized internal reading, never an adapter's raw response. */
export function readNetworkObservation(
  source: NetworkSource | null,
  input: unknown,
  evaluatedAt: number,
) {
  if (!source) return { status: 'unknown' } as const;
  const parsed = observation.safeParse(input);
  if (!parsed.success) return { status: 'unknown' } as const;
  const reading = parsed.data;
  if (source.connectionId !== reading.connectionId || source.generation !== reading.generation)
    return { status: 'unknown' } as const;
  const { measurement, observedAt } = reading;
  const intervalSeconds = source.intervalSeconds[measurement.metric];
  if (intervalSeconds === undefined) return { status: 'unsupported' } as const;
  if ('clientId' in measurement && source.individualCollection !== true)
    return { status: 'disabled' } as const;
  const status = periodicEvidenceFreshness({
    observedAt,
    evaluatedAt,
    intervalSeconds,
    usable: true,
  });
  if (status === 'unknown') return { status } as const;
  if (status === 'stale') return { status, observedAt } as const;
  return { status, reading } as const;
}
