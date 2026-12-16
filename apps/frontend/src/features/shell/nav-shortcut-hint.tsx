import { Kbd } from '@homora/ui/kbd';
import { chordFor } from './shortcuts';

/** The keys that open a destination, shown beside it where there is room. */
export function NavShortcutHint({ id }: { id: Parameters<typeof chordFor>[0] }) {
  const keys = chordFor(id);
  if (!keys) return null;
  return (
    <span className="ml-auto hidden items-center gap-1 md:flex" aria-hidden="true">
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </span>
  );
}
