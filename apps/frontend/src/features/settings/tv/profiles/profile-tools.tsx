import { useState } from 'react';
import { CalendarClock, Download, Plus, Upload } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { presetProfile } from '@/features/workspace/tv/profiles/index';
import { addProfile, isFull } from '@/features/workspace/tv/store';
import type { TvStoreAccess } from '@/features/workspace/tv/use-tv-store';
import { t } from '@/i18n/index';
import { downloadProfiles } from './download-profiles';
import { ImportDialog } from '../importing/index';
import { ScheduleDialog } from '../scheduling/index';
import { NameDialog } from './name-dialog';

/** Create a profile from nothing, or move profiles in and out as a file. */
export function ProfileTools({ access }: { access: TvStoreAccess }) {
  const [open, setOpen] = useState<'create' | 'import' | 'schedule' | null>(null);
  const close = () => setOpen(null);
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={isFull(access.store)}
        onClick={() => setOpen('create')}
      >
        <Plus /> {t('tvSetup.profiles.create')}
      </Button>
      <Button type="button" variant="outline" onClick={() => setOpen('import')}>
        <Upload /> {t('tvSetup.profiles.import')}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={access.store.profiles.length === 0}
        onClick={() => downloadProfiles(access.store.profiles, access.installationId!)}
      >
        <Download /> {t('tvSetup.profiles.exportAll')}
      </Button>
      <Button type="button" variant="outline" onClick={() => setOpen('schedule')}>
        <CalendarClock /> {t('tvSetup.schedule.title')}
      </Button>
      {open === 'schedule' && <ScheduleDialog access={access} onClose={close} />}
      {open === 'create' && (
        <NameDialog
          title={t('tvSetup.profiles.create')}
          initial=""
          onClose={close}
          onSubmit={(name) => {
            access.update((store) => addProfile(store, presetProfile('custom', name)).store);
            close();
          }}
        />
      )}
      {open === 'import' && <ImportDialog access={access} onClose={close} />}
    </div>
  );
}
