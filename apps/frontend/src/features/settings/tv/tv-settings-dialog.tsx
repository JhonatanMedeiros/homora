import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { formatCycle } from '@/features/workspace/tv/playback';
import type { ProfileChange, TvProfile } from '@/features/workspace/tv/profile';
import type { TvPresentation } from '@/features/workspace/tv/use-tv-view';
import { t } from '@/i18n';
import { PlaybackOptions } from './playback-options';
import { PlaylistEditor } from './playlist-editor';

type Props = {
  open: boolean;
  profile: TvProfile;
  presentation: TvPresentation | null;
  /** Seconds one full turn takes, with the subpages measured so far. */
  cycle: number;
  onChange: ProfileChange;
  onClose: () => void;
  onSave?: () => void;
  onChooseProfile: () => void;
};

/** Settings reached from the presentation, which waits while they are open. */
export function TvSettingsDialog(props: Props) {
  const { profile, presentation, onChange } = props;
  return (
    <Dialog open={props.open} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('tv.settings')}</DialogTitle>
          <DialogDescription>
            {t('tvSetup.editor.description', {
              name: profile.name,
              time: formatCycle(props.cycle),
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
          <p className="text-sm text-muted-foreground">
            {t(props.onSave ? 'tvSetup.editor.draft' : 'tvSetup.editor.kept')}
          </p>
          {props.onSave && (
            <Button type="button" variant="outline" onClick={props.onSave}>
              {t('tvSetup.editor.saveAs')}
            </Button>
          )}
        </div>
        <PlaybackOptions profile={profile} onChange={onChange} />
        <PlaylistEditor profile={profile} presentation={presentation} onChange={onChange} />
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="button" variant="outline" onClick={props.onChooseProfile}>
            {t('tvSetup.editor.profiles')}
          </Button>
          <Button type="button" onClick={props.onClose}>
            {t('tvSetup.editor.done')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
