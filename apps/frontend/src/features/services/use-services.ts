import { useCallback, useMemo, useState, type SetStateAction } from 'react';
import type { HostLink, Service } from '@homora/shared';
import { groups, pages as pageRoutes, services as serviceRoutes } from '@homora/contracts';
import { byPosition, isPrivateHost, type ServiceGroup } from '@/lib/services';
import { compareText, t } from '@/i18n';
import { useServiceOrdering } from '@/features/services/use-service-ordering';
import { api } from '@/lib/api-client';
import { invalidate, setApiData, useApiQuery } from '@/lib/server-state';

const collator = compareText;
const PAGE_KEY = 'homora-page';

function storedPage(): number | null {
  try {
    const value = Number(localStorage.getItem(PAGE_KEY));
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Services screen data: list, groups, availability, and the ordering of both. */
const listedEvery = (
  next: SetStateAction<Service[]> | SetStateAction<ServiceGroup[]>,
  current: unknown[],
) => (typeof next === 'function' ? next(current as never) : next);

/** Services screen data: list, groups, availability, and the ordering of both. */
export function useServices() {
  const serviceQuery = useApiQuery(serviceRoutes.list);
  // Groups and pages are optional extras: a failed read keeps the cards on screen.
  const groupQuery = useApiQuery(groups.list);
  const pageQuery = useApiQuery(pageRoutes.list);
  const statusQuery = useApiQuery(serviceRoutes.status, undefined, { refetchInterval: 60_000 });
  const services = useMemo(() => serviceQuery.data ?? [], [serviceQuery.data]);
  const groupRows = useMemo(() => groupQuery.data ?? [], [groupQuery.data]);
  const pages = useMemo(() => pageQuery.data ?? [], [pageQuery.data]);
  const statuses = useMemo(() => statusQuery.data ?? {}, [statusQuery.data]);
  const [chosenPage, setChosenPage] = useState<number | null>(storedPage);
  const [cleared, setCleared] = useState(0);
  const loaded = serviceQuery.data !== undefined;
  // A failed reload keeps the cards on screen with the error; a later success clears it.
  const failedAt = serviceQuery.isError ? serviceQuery.errorUpdatedAt : 0;
  const loadError = failedAt > cleared ? t('error.loadServices') : '';
  const setLoadError = useCallback((message: string) => setCleared(message ? 0 : Date.now()), []);
  // Monitoring is auxiliary and does not block services; the page only notes the lag.
  const statusError = statusQuery.isError;
  /** When the statuses on screen were read, so a lost connection can say how old they are. */
  const statusAt = statusQuery.dataUpdatedAt || null;

  const setServices = useCallback(
    (next: SetStateAction<Service[]>) =>
      setApiData(
        serviceRoutes.list,
        undefined,
        (current) => listedEvery(next, current ?? []) as Service[],
      ),
    [],
  );
  const setGroupRows = useCallback(
    (next: SetStateAction<ServiceGroup[]>) =>
      setApiData(
        groups.list,
        undefined,
        (current) => listedEvery(next, current ?? []) as ServiceGroup[],
      ),
    [],
  );

  const refresh = useCallback(async () => {
    await invalidate(serviceRoutes.list, groups.list, pageRoutes.list);
  }, []);

  async function deleteService(id: number): Promise<boolean> {
    try {
      await api.request(serviceRoutes.remove, { params: { id: String(id) } });
      return true;
    } catch {
      return false;
    }
  }

  /** Links a card to a guest, unlinks it, or (with `external`) marks it as not running on a guest. */
  async function linkHost(id: number, host: HostLink | null, external?: boolean): Promise<boolean> {
    try {
      await api.request(serviceRoutes.setHost, {
        params: { id },
        body: external === undefined ? { host } : { host, external },
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Marks or unmarks a favorite; the list reloads so every view agrees. */
  async function pin(id: number, pinned: boolean): Promise<boolean> {
    try {
      await api.request(serviceRoutes.pin, { params: { id }, body: { pinned } });
      await refresh();
      return true;
    } catch {
      return false;
    }
  }

  const retryStatuses = useCallback(() => void statusQuery.refetch(), [statusQuery]);

  const groupPosition = useCallback(
    (name: string) => groupRows.find((group) => group.name === name)?.position ?? 9999,
    [groupRows],
  );
  const categories = useMemo(
    () =>
      [...new Set([...groupRows.map((g) => g.name), ...services.map((s) => s.category)])].sort(
        (a, b) => groupPosition(a) - groupPosition(b) || collator(a, b),
      ),
    [services, groupRows, groupPosition],
  );
  const sortedIn = useCallback(
    (category: string) =>
      services
        .filter((item) => item.category === category)
        .sort((a, b) => byPosition(a, b) || collator(a.name, b.name)),
    [services],
  );

  // The remembered page can be gone (deleted elsewhere): fall back to the first one.
  const activePageId = pages.some((page) => page.id === chosenPage)
    ? (chosenPage as number)
    : (pages[0]?.id ?? 0);
  const selectPage = useCallback((id: number) => {
    setChosenPage(id);
    try {
      localStorage.setItem(PAGE_KEY, String(id));
    } catch {
      /* storage unavailable: the choice lasts until the tab closes */
    }
  }, []);
  /** The page a group is on; a group without a row (cards only) sits on the first page. */
  const pageIdOf = useCallback(
    (category: string) =>
      groupRows.find((group) => group.name === category)?.pageId ?? pages[0]?.id ?? 0,
    [groupRows, pages],
  );

  /** Private network services without authorization: monitor does not poll them. */
  const blockedIds = useMemo(
    () =>
      new Set(
        services.filter((s) => s.allowPrivate !== true && isPrivateHost(s.url)).map((s) => s.id),
      ),
    [services],
  );

  const ordering = useServiceOrdering({
    setServices,
    categories,
    groupRows,
    setGroupRows,
    sortedIn,
    refresh,
  });

  return {
    services,
    loaded,
    groupRows,
    pages,
    activePageId,
    selectPage,
    pageIdOf,
    statuses,
    statusError,
    statusAt,
    retryStatuses,
    loadError,
    setLoadError,
    categories,
    sortedIn,
    blockedIds,
    refresh,
    deleteService,
    linkHost,
    pin,
    ...ordering,
  };
}
