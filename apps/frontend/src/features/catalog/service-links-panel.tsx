import { FieldGroup } from '@homora/ui/field';
import { DependencyPicker } from '@/features/topology/dependency-picker';
import { HostPicker } from '@/features/topology/host-picker/index';
import type { FormDependencies, FormHosts } from './service-form/index';

/** Where the service runs and what it depends on. */
export function LinksPanel({
  hosts,
  dependencies,
}: {
  hosts?: FormHosts;
  dependencies?: FormDependencies;
}) {
  return (
    <FieldGroup className="gap-4">
      {hosts && <HostPicker {...hosts} />}
      {dependencies && <DependencyPicker {...dependencies} />}
    </FieldGroup>
  );
}
