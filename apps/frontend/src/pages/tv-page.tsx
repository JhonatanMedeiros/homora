import { useNavigate } from 'react-router';
import { useAppearance } from '@/features/settings/appearance/index';
import { useCustomCss } from '@/features/settings/custom-css/index';
import { TvPicker } from '@/features/settings/tv/profiles/index';
import { TvSession } from '@/features/settings/tv/tv-session';
import { useTvSession } from '@/features/settings/tv/use-tv-session';
import { Waiting } from '@/features/workspace/tv/playback/index';
import { placeToReturnTo } from '@/lib/tv-route';

/** TV Mode: the picker unless a page was asked for, then the presentation. It inherits the dashboard's whole appearance. */
export function TvPage() {
  useAppearance();
  useCustomCss();
  const navigate = useNavigate();
  const exit = () => void navigate(placeToReturnTo());
  const tv = useTvSession();

  if (tv.session)
    return (
      <TvSession
        profile={tv.session.profile}
        schedule={tv.schedule}
        warn={!tv.session.follows}
        onChange={tv.change}
        onSave={tv.session.saved ? undefined : tv.save}
        onChooseProfile={tv.leave}
        onExit={exit}
      />
    );
  if (tv.pending) return <Waiting failed={false} />;
  return <TvPicker access={tv.access} onStart={tv.start} onExit={exit} />;
}
