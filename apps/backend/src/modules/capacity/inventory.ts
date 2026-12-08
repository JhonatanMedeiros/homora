import { z } from 'zod';

const usage = z.object({
  used: z.number().finite().nonnegative(),
  total: z.number().finite().positive(),
});
const metrics = z
  .object({
    cpu: z.number().finite().min(0).max(1).optional(),
    memory: usage.optional(),
    disk: usage.optional(),
  })
  .optional();
const inventory = z.object({
  nodes: z.array(z.object({ name: z.string().max(63), status: z.string(), metrics })).max(1000),
  guests: z
    .array(
      z.object({
        vmid: z.number().int().positive(),
        type: z.enum(['qemu', 'lxc']),
        status: z.string(),
        metrics,
      }),
    )
    .max(5000),
});

/** A missing, stopped, ambiguous or malformed resource is unknown, never zero. */
export function inventoryReading(
  data: unknown,
  key: string,
  metric: string,
): { used: number; total: number } | null {
  const parsed = inventory.safeParse(data);
  if (!parsed.success) return null;
  const node = /^node:([A-Za-z0-9][A-Za-z0-9-]{0,62})$/u.exec(key);
  const guest = /^guest:(qemu|lxc):([1-9][0-9]*)$/u.exec(key);
  const matches = node
    ? parsed.data.nodes.filter((item) => item.name === node[1] && item.status === 'online')
    : guest
      ? parsed.data.guests.filter(
          (item) =>
            item.type === guest[1] && item.vmid === Number(guest[2]) && item.status === 'running',
        )
      : [];
  if (matches.length !== 1) return null;
  const values = matches[0]!.metrics;
  if (metric === 'cpu' && values?.cpu !== undefined) return { used: values.cpu, total: 1 };
  if (metric === 'memory') return values?.memory ?? null;
  if (metric === 'disk' && node) return values?.disk ?? null;
  return null;
}
