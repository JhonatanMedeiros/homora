/** What is happening, in a sentence and as a path: internet, router, devices. */
import type { ReactNode } from 'react';
import { Card, CardContent } from '@homora/ui/card';
import { HourStrip } from '@/features/monitoring/network/index';
import { AttentionLine } from './device-stats';
import { Headline } from './headline';
import { NetworkPath } from './network-path';

export function NetworkHero({ speed }: { speed: ReactNode }) {
  return (
    <Card>
      <CardContent className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col items-stretch justify-between gap-3 md:flex-row md:items-start">
          <div className="flex min-w-0 flex-col gap-1">
            <Headline />
            <AttentionLine />
          </div>
          <div className="min-w-0 md:max-w-xs md:shrink-0">{speed}</div>
        </div>
        <NetworkPath />
        <HourStrip />
      </CardContent>
    </Card>
  );
}
