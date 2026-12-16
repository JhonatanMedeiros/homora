import type { ComponentProps, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';

export function Disclosure({
  label,
  children,
  ...props
}: ComponentProps<typeof Collapsible> & { label: ReactNode }) {
  return (
    <Collapsible {...props}>
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="group h-auto min-h-9 max-w-full justify-start py-2 whitespace-normal text-left"
        >
          <ChevronRight aria-hidden="true" className="group-data-[state=open]:rotate-90" />
          {label}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
