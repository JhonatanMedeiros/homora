import { useState } from 'react';
import { parseIconName, type IconView } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Input } from '@homora/ui/input';
import { t } from '@/i18n';
import type { IconLibraryState } from './use-icon-library';

export function IconRename({
  icon,
  library,
  onDone,
}: {
  icon: IconView;
  library: IconLibraryState;
  onDone: () => void;
}) {
  const [name, setName] = useState(icon.name);
  const valid = parseIconName(name);
  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!valid) return;
        void (async () => {
          if (await library.update(icon.id, { name: valid })) onDone();
        })();
      }}
    >
      <Input
        className="min-w-40 flex-1"
        value={name}
        maxLength={60}
        aria-label={t('iconLibrary.nameOf', { name: icon.name })}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="button" variant="outline" className="pointer-coarse:h-11" onClick={onDone}>
        {t('iconLibrary.cancel')}
      </Button>
      <Button type="submit" className="pointer-coarse:h-11" disabled={!valid || library.busy}>
        {t('iconLibrary.saveName')}
      </Button>
    </form>
  );
}
