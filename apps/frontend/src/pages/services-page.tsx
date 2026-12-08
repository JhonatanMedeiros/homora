import type { ComponentProps } from 'react';
import { ServicesPage as ServicesContent } from '@/features/workspace/home/services-screen';
import { HeartbeatLinksProvider } from '@/features/workspace/heartbeat-links-provider';
export { ServicesContent as ServicesPage };
export type { FocusRequest } from '@/features/workspace/home/services-screen';

export function ServicesPageWithHeartbeats(props: ComponentProps<typeof ServicesContent>) {
  return (
    <HeartbeatLinksProvider>
      <ServicesContent {...props} />
    </HeartbeatLinksProvider>
  );
}
