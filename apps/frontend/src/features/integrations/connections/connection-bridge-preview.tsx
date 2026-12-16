import { ArrowLeftRight } from 'lucide-react';
import { integrationDefinition } from '@homora/integrations';
import { Badge } from '@homora/ui/badge';
import { BrandMark } from '@/components/brand-mark';
import { t, tOr } from '@/i18n/index';
import { ConnectionMark } from './connection-mark';
import { labels, type Kind } from './connection-model';

/** Two-tile visual link preview showing Homora connected read-only to the chosen integration. */
export function ConnectionBridgePreview({ type }: { type: Kind }) {
  const serviceName = labels[type] ?? type;
  const capabilities = integrationDefinition(type)?.capabilities ?? [];
  return (
    <div
      data-homora="connection-bridge-preview"
      className="flex flex-col gap-2 rounded-lg border bg-muted/25 px-3 py-2.5"
    >
      <div className="flex items-center justify-center gap-3">
        <div className="flex items-center gap-2 rounded-md border bg-card px-2.5 py-1.5 text-xs font-medium">
          <BrandMark iconOnly className="pointer-events-none size-5 p-0" />
          <span>Homora</span>
        </div>
        <span aria-hidden="true" className="flex items-center gap-1 text-muted-foreground">
          <span className="h-px w-4 border-t border-dashed border-border" />
          <ArrowLeftRight className="size-3.5" />
          <span className="h-px w-4 border-t border-dashed border-border" />
        </span>
        <div className="flex items-center gap-2 rounded-md border bg-card px-2.5 py-1.5 text-xs font-medium">
          <ConnectionMark type={type} />
          <span>{serviceName}</span>
        </div>
      </div>
      {capabilities.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1">
          {capabilities.map((capability) => (
            <Badge key={capability} variant="secondary" className="text-[11px] font-normal">
              {tOr(`catalog.${capability}`, capability)}
            </Badge>
          ))}
        </div>
      )}
      <p className="text-center text-[11px] text-muted-foreground">
        {t('connections.previewBridge', { name: serviceName })}
      </p>
    </div>
  );
}
