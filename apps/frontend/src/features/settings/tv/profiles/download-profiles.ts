import { exportProfiles } from '@/features/workspace/tv/profiles/index';
import type { TvProfile } from '@/features/workspace/tv/profiles/index';

export function downloadProfiles(profiles: TvProfile[], installationId: string) {
  const url = URL.createObjectURL(
    new Blob([exportProfiles(profiles, installationId)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'homora-tv-profiles.json';
  link.click();
  URL.revokeObjectURL(url);
}
