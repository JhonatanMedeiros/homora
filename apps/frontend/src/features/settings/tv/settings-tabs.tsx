import { Tabs, TabsContent, TabsList, TabsTrigger } from '@homora/ui/tabs';
import type { ProfileChange, TvProfile } from '@/features/workspace/tv/profile';
import type { TvPresentation } from '@/features/workspace/tv/use-tv-view';
import { t } from '@/i18n';
import { IncidentOptions } from './incident-options';
import { PlaybackOptions } from './playback-options';
import { PlaylistEditor } from './playlist-editor';

type Props = {
  profile: TvProfile;
  presentation: TvPresentation | null;
  onChange: ProfileChange;
};

export function SettingsTabs({ profile, presentation, onChange }: Props) {
  return (
    <Tabs defaultValue="screens" className="gap-4">
      <TabsList>
        <TabsTrigger value="screens">{t('tvSetup.tab.screens')}</TabsTrigger>
        <TabsTrigger value="incidents">{t('tvSetup.tab.incidents')}</TabsTrigger>
      </TabsList>
      <TabsContent value="screens" className="flex flex-col gap-4">
        <PlaybackOptions profile={profile} onChange={onChange} />
        <PlaylistEditor profile={profile} presentation={presentation} onChange={onChange} />
      </TabsContent>
      <TabsContent value="incidents">
        <IncidentOptions profile={profile} onChange={onChange} />
      </TabsContent>
    </Tabs>
  );
}
