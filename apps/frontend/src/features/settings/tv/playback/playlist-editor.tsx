import { useState } from 'react';
import {
  duplicateEntry,
  moveEntry,
  removeEntry,
  updateEntry,
  addEntry,
} from '@/features/workspace/tv/playback/index';
import type { ProfileChange, TvProfile } from '@/features/workspace/tv/profiles/index';
import { entryTitle, skippedReason } from '@/features/workspace/tv/slides/index';
import type { TvPresentation } from '@/features/workspace/tv/use-tv-view';
import { t } from '@/i18n/index';
import { AddScreen } from '../add-screen';
import { EntryPreview } from './entry-preview';
import { EntryRow, type EntryActions } from './entry-row';

type Props = {
  profile: TvProfile;
  presentation: TvPresentation | null;
  onChange: ProfileChange;
};

/** The screens of a profile, in order. Every change shows on the presentation at once. */
export function PlaylistEditor({ profile, presentation, onChange }: Props) {
  const [previewing, setPreviewing] = useState<string | null>(null);
  const pages = presentation?.view.pages ?? [];
  const actions: EntryActions = {
    update: (id, change) => onChange((now) => updateEntry(now, id, change)),
    move: (id, to) => onChange((now) => moveEntry(now, id, to)),
    duplicate: (id) => onChange((now) => duplicateEntry(now, id)),
    remove: (id) => onChange((now) => removeEntry(now, id)),
    preview: (id) => setPreviewing((now) => (now === id ? null : id)),
  };
  const shown = profile.playlist.find((entry) => entry.id === previewing);

  return (
    <section className="flex flex-col gap-2" aria-labelledby="tv-playlist">
      <h3 id="tv-playlist" className="font-medium">
        {t('tvSetup.editor.playlist')}
      </h3>
      <ol className="flex flex-col gap-2">
        {profile.playlist.map((entry, index) => {
          const skipped = presentation?.skipped.find((item) => item.entry.id === entry.id);
          const page = entry.kind === 'page' && pages.find((item) => item.id === entry.page.id);
          return (
            <EntryRow
              key={entry.id}
              entry={entry}
              name={(page && page.name) || entryTitle(entry)}
              index={index}
              count={profile.playlist.length}
              seconds={profile.seconds}
              problem={skipped ? skippedReason(skipped) : null}
              previewing={previewing === entry.id}
              actions={actions}
            />
          );
        })}
      </ol>
      {shown && presentation && <EntryPreview entry={shown} presentation={presentation} />}
      <AddScreen
        pages={pages}
        count={profile.playlist.length}
        onAdd={(entry) => onChange((now) => addEntry(now, entry))}
      />
    </section>
  );
}
