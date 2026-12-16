import { DARK_BRAND_ICON_NAMES } from '@homora/icons';
import { firstCharacter } from '@homora/utils';
import { useState } from 'react';
import { brandIconUrl, iconKind, iconRegistry } from '@/lib/icons';
import { remoteImagesAllowed } from '@/lib/runtime-mode';
import { upper } from '@/i18n';
import { cn } from '@homora/ui/lib/utils';
import { UploadedIcon } from './uploaded-icon';

/**
 * Service icon: built-in name (`lucide:server`), brand logo (`brand:plex`), image by URL, emoji, or short
 * text. If the name does not exist or the image fails to load, uses the initial of the name.
 */
export function ServiceIcon({ icon, name }: { icon?: string; name: string }) {
  const value = icon ?? '';
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initial = upper(firstCharacter(name));
  const kind = iconKind(value);
  if (kind === 'upload')
    return <UploadedIcon id={value.slice('upload:'.length)} fallback={initial} />;
  if (kind === 'lucide') {
    const Icon = iconRegistry[value.slice('lucide:'.length)];
    if (Icon) return <Icon aria-hidden="true" className="size-5" />;
  }
  if ((kind === 'brand' || (kind === 'image' && remoteImagesAllowed())) && failedUrl !== value) {
    return (
      <img
        src={kind === 'brand' ? brandIconUrl(value.slice('brand:'.length)) : value}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className={cn(
          'size-6 object-contain',
          kind === 'brand' &&
            DARK_BRAND_ICON_NAMES.has(value.slice('brand:'.length)) &&
            'dark:rounded-sm dark:bg-white/90 dark:p-0.5',
        )}
        onError={() => setFailedUrl(value)}
      />
    );
  }
  return kind === 'text' ? value : initial;
}
