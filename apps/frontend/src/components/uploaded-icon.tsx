import { useState } from 'react';
import { iconLibrary } from '@homora/contracts';
import { cn } from '@homora/ui/lib/utils';
import { useApiQuery } from '@/lib/server-state';

/**
 * A picture from the local library. Very dark and very light pictures get a backing in the theme
 * where they would otherwise disappear.
 */
export function UploadedIcon({ id, fallback }: { id: string; fallback: string }) {
  const { data } = useApiQuery(iconLibrary.list);
  const [failed, setFailed] = useState<string | null>(null);
  const icon = data?.icons.find((item) => item.id === id);
  if (!icon || failed === icon.version) return fallback;
  return (
    <img
      src={`/api/icons/${icon.id}?v=${icon.version}`}
      alt=""
      loading="lazy"
      className={cn(
        'size-6 object-contain',
        icon.tone === 'dark' && 'dark:rounded-sm dark:bg-foreground/90 dark:p-0.5',
        icon.tone === 'light' && 'rounded-sm bg-foreground/80 p-0.5 dark:bg-transparent dark:p-0',
      )}
      onError={() => setFailed(icon.version)}
    />
  );
}
