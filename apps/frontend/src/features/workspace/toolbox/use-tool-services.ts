import { useContext } from 'react';
import type { Service } from '@homora/shared';
import { ToolServicesContext } from './tool-services-context';

export function useToolServices(): readonly Service[] {
  return useContext(ToolServicesContext);
}
