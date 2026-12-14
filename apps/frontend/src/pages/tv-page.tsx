import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppearance } from '@/features/settings/use-appearance';
import { useCustomCss } from '@/features/settings/use-custom-css';
import { TvPicker } from '@/features/settings/tv/tv-picker';
import type { PresetId } from '@/features/workspace/tv/presets';
import { ClockFace } from '@/features/workspace/tv/screens/clock-face';
import { TvShell } from '@/features/workspace/tv/tv-shell';
import { placeToReturnTo } from '@/lib/tv-route';

/** TV Mode: the picker, then the presentation. It inherits the dashboard's whole appearance. */
export function TvPage() {
  useAppearance();
  useCustomCss();
  const navigate = useNavigate();
  const [preset, setPreset] = useState<PresetId | null>(null);
  const exit = () => void navigate(placeToReturnTo());

  if (preset === null) return <TvPicker onStart={setPreset} onExit={exit} />;
  return (
    <TvShell onSettings={() => setPreset(null)} onExit={exit}>
      <div className="flex flex-1 items-center justify-center">
        <ClockFace />
      </div>
    </TvShell>
  );
}
