import { CapacityDetail, CapacityOverview } from '@/features/monitoring/capacity/index';

export function CapacityPage({ id }: { id?: string }) {
  return id ? <CapacityDetail key={id} id={id} /> : <CapacityOverview />;
}
