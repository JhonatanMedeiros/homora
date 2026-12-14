import { handleCatalogWrite } from './routes-write-catalog';
import { handleOpsWrite } from './routes-write-ops';
import { handleProposalAndWidgetWrite } from './routes-write-proposals';
import type { PlaygroundStore } from './store';

/** Combines all Playground local write handlers; unknown writes return null (501). */
export function handleWriteRoute(
  store: PlaygroundStore,
  method: string,
  pathname: string,
  searchParams: URLSearchParams,
  body: unknown,
): Response | null {
  return (
    handleCatalogWrite(store, method, pathname, searchParams, body) ??
    handleOpsWrite(store, method, pathname, body) ??
    handleProposalAndWidgetWrite(store, method, pathname, body)
  );
}
