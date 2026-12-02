import { useCallback, useEffect, useMemo, useState } from 'react';
import type { HostLink, Service } from '@homora/shared';
import { byPosition, isPrivateHost, type ServiceGroup, type ServiceStatus } from '@/lib/services';
import { compareText, t } from '@/i18n';
import type { PageRow } from '@/features/home-pages/use-pages';
import { useServiceOrdering } from '@/features/dashboard/use-service-ordering';
import { listOf, mapOf, objectOf, readJson } from '@/lib/response';
import { usePolling } from '@/hooks/use-polling';

const collator = compareText;
const json = { 'Content-Type': 'application/json' };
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
export function useServices() {
  const [services, setServices] = useState<Service[]>([]);
  const [groupRows, setGroupRows] = useState<ServiceGroup[]>([]);
  const [pages, setPages] = useState<PageRow[]>([]);
  const [chosenPage, setChosenPage] = useState<number | null>(storedPage);
  const [statuses, setStatuses] = useState<Record<number, ServiceStatus>>({});
  const [loadError, setLoadError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [statusError, setStatusError] = useState(false);
  /** When the statuses on screen were read, so a lost connection can say how old they are. */
  const [statusAt, setStatusAt] = useState<number | null>(null);
  const [statusAttempt, setStatusAttempt] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const [response, groupResponse, pageResponse] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/groups').catch(() => null),
        fetch('/api/pages').catch(() => null),
      ]);
      if (!response.ok) throw Error();
      const [nextServices, nextGroups, nextPages] = await Promise.all([
        readJson(response, listOf(objectOf<Service>({ id: 'number' }))),
        groupResponse?.ok
          ? readJson(
              groupResponse,
              listOf(objectOf<ServiceGroup>({ id: 'number', name: 'string' })),
            ).catch(() => null)
          : null,
        pageResponse?.ok
          ? readJson(pageResponse, listOf(objectOf<PageRow>({ id: 'number' }))).catch(() => null)
          : null,
      ]);
      setServices(nextServices);
      setLoaded(true);
      if (nextGroups) setGroupRows(nextGroups);
      if (nextPages) setPages(nextPages);
      setLoadError('');
    } catch {
      setLoadError(t('error.loadServices'));
    }
  }, []);

  async function deleteService(id: number): Promise<boolean> {
    try {
      const response = await fetch(`/api/services/${id}`, { method: 'DELETE' });
      return response.ok;
    } catch {
      return false;
    }
  }

  /** Links a card to a guest, unlinks it, or (with `external`) marks it as not running on a guest. */
  async function linkHost(id: number, host: HostLink | null, external?: boolean): Promise<boolean> {
    try {
      const response = await fetch(`/api/services/${id}/host`, {
        method: 'PUT',
        headers: json,
        body: JSON.stringify(external === undefined ? { host } : { host, external }),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /** Marks or unmarks a favorite; the list reloads so every view agrees. */
  async function pin(id: number, pinned: boolean): Promise<boolean> {
    try {
      const response = await fetch(`/api/services/${id}/pin`, {
        method: 'PUT',
        headers: json,
        body: JSON.stringify({ pinned }),
      });
      if (!response.ok) return false;
      await refresh();
      return true;
    } catch {
      return false;
    }
  }

  useEffect(() => {
    let active = true;
    fetch('/api/services')
      .then((response) => {
        if (!response.ok) throw new Error();
        return readJson(response, listOf(objectOf<Service>({ id: 'number' })));
      })
      .then((data) => {
        if (active) {
          setServices(data);
          setLoaded(true);
          setLoadError('');
        }
      })
      .catch(() => {
        if (active) setLoadError(t('error.loadServices'));
      });
    fetch('/api/groups')
      .then((response) =>
        response.ok
          ? readJson(response, listOf(objectOf<ServiceGroup>({ id: 'number', name: 'string' })))
          : [],
      )
      .then((data) => {
        if (active) setGroupRows(data);
      })
      .catch(() => {});
    fetch('/api/pages')
      .then((response) =>
        response.ok ? readJson(response, listOf(objectOf<PageRow>({ id: 'number' }))) : [],
      )
      .then((data) => {
        if (active) setPages(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  usePolling(
    async (signal) => {
      try {
        const response = await fetch('/api/service-status', { signal });
        if (!response.ok) throw new Error();
        const data = await readJson(response, mapOf(objectOf<ServiceStatus>()));
        if (!signal.aborted) {
          setStatuses(data);
          setStatusError(false);
          setStatusAt(Date.now());
        }
      } catch {
        // Monitoring is auxiliary and does not block services; the page only notes the lag.
        if (!signal.aborted) setStatusError(true);
      }
    },
    60_000,
    { resetKey: statusAttempt },
  );
  const retryStatuses = useCallback(() => setStatusAttempt((value) => value + 1), []);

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
