import type { ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { SummaryCard } from '@/features/workspace/summary-cards';

/** A framed card with a short message and, at most, one way forward. */
export function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <SummaryCard title={title}>
      <div className="flex flex-col items-start gap-1 text-sm">
        <p className="text-muted-foreground">{text}</p>
        {action && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 pointer-coarse:min-h-11"
            onClick={action.onClick}
          >
            {action.label}
          </Button>
        )}
      </div>
    </SummaryCard>
  );
}

/** The widget's own name and what it was narrowed to, above what it shows. */
export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <p className="text-xs font-medium break-words text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}
