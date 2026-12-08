import { createContext } from 'react';
import type { WidgetHost } from '@homora/widgets/ui';

type FilterStatus = NonNullable<NonNullable<WidgetHost['monitoring']>['filterStatus']>;

/** Set by the home page, so that a widget can filter the services by status. */
export const WidgetStatusFilterContext = createContext<FilterStatus | undefined>(undefined);
