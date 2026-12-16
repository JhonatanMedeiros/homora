import { Copy, Download, MoreHorizontal, Pencil, RotateCcw, Star, Trash2 } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import type { TvProfile } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n/index';

export type ProfileAction = 'rename' | 'duplicate' | 'prefer' | 'export' | 'reset' | 'delete';

const ACTIONS = [
  ['rename', Pencil],
  ['duplicate', Copy],
  ['prefer', Star],
  ['export', Download],
  ['reset', RotateCcw],
  ['delete', Trash2],
] as const;

type Props = {
  profile: TvProfile;
  preferred: boolean;
  onStart: () => void;
  onAction: (action: ProfileAction) => void;
};

/** A saved profile. The preferred one stands out, but starting it is always asked for. */
export function ProfileCard({ profile, preferred, onStart, onAction }: Props) {
  const label = (action: ProfileAction) =>
    action === 'prefer' && preferred
      ? t('tvSetup.profiles.unprefer')
      : t(`tvSetup.profiles.${action}`);
  return (
    <li
      className={
        preferred
          ? 'flex items-center gap-2 rounded-xl border border-primary bg-card p-3'
          : 'flex items-center gap-2 rounded-xl border bg-card p-3'
      }
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{profile.name}</p>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {t(`tvSetup.preset.${profile.preset}`)} · {t(`tvSetup.mode.${profile.privacy.mode}`)}
          {preferred && <Badge variant="outline">{t('tvSetup.profiles.preferred')}</Badge>}
        </p>
      </div>
      <Button
        type="button"
        aria-label={t('tvSetup.profiles.startNamed', { name: profile.name })}
        onClick={onStart}
      >
        {t('tvSetup.profiles.start')}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('tvSetup.profiles.menu', { name: profile.name })}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {ACTIONS.map(([action, Icon]) => (
            <div key={action} className="contents">
              {action === 'delete' && <DropdownMenuSeparator />}
              <DropdownMenuItem
                variant={action === 'delete' ? 'destructive' : 'default'}
                onSelect={() => onAction(action)}
              >
                <Icon /> {label(action)}
              </DropdownMenuItem>
            </div>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
