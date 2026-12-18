import { useEffect, useState, type ComponentType, type ReactNode } from 'react';

/**
 * A page downloaded on demand. Unlike `React.lazy` it needs no Suspense boundary, whose fallback
 * React keeps on screen for 300 ms even when the code has already arrived.
 */
export function splitPage<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
  fallback: ReactNode,
) {
  let loaded: ComponentType<Props> | undefined;
  const preload = async () => (loaded ??= await load());
  function SplitPage(props: Props) {
    const [page, setPage] = useState<{ Component?: ComponentType<Props>; error?: unknown }>(() => ({
      Component: loaded,
    }));
    useEffect(() => {
      if (page.Component) return;
      let mounted = true;
      preload().then(
        (Component) => mounted && setPage({ Component }),
        (error: unknown) => mounted && setPage({ error }),
      );
      return () => {
        mounted = false;
      };
    }, [page.Component]);
    // The error boundary shows a failed download, as it does for any other page.
    if (page.error)
      throw page.error instanceof Error
        ? page.error
        : new Error('Failed to load page', { cause: page.error });
    return page.Component ? <page.Component {...props} /> : fallback;
  }
  /** Starts the download early; a failure is reported when the page is rendered. */
  const warm = () => void preload().catch(() => {});
  return Object.assign(SplitPage, { warm });
}
