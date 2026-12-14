import type { ReactNode } from 'react';
import type { Service } from '@homora/shared';
import { ToolServicesContext } from './tool-services-context';

/** Services already loaded for the signed-in shell. Tools must not request them again. */
export function ToolServicesProvider({
  services,
  children,
}: {
  services: readonly Service[];
  children: ReactNode;
}) {
  return <ToolServicesContext.Provider value={services}>{children}</ToolServicesContext.Provider>;
}
