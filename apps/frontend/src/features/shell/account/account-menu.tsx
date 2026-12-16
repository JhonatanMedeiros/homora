import { useState } from 'react';
import { Contrast, ExternalLink, LogOut, Sparkles, Tv, UserRound } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import type { Profile } from '@/features/settings/account/account-model';
import { AccountMenuTrigger } from './account-menu-trigger';
import { useAccountMenu } from './use-account-menu';
import { VersionMenuItem } from '../version-menu-item';
import { ReleasesDialog } from '@/features/shell/releases/releases-dialog';
import { isPlaygroundMode } from '@/lib/runtime-mode';
import { t } from '@/i18n/index';

type Props = {
  profile: Profile | null;
  onAccount: () => void;
  onTvMode: () => void;
  onLogout: () => void;
  /** Where the menu opens from: the bottom of the rail, or the right of the top bar. */
  placement: 'rail' | 'header';
  /** Show the person's name beside the avatar in an expanded sidebar. */
  expanded?: boolean;
};

/** The person's menu: account, theme, what is new and signing out. */
export function AccountMenu({
  profile,
  onAccount,
  onTvMode,
  onLogout,
  placement,
  expanded = false,
}: Props) {
  const [releasesOpen, setReleasesOpen] = useState(false);
  const { toggleTheme, feed, installedTag, updateAvailable } = useAccountMenu();
  const playground = isPlaygroundMode();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <AccountMenuTrigger
            profile={profile}
            updateAvailable={!playground && updateAvailable}
            expanded={expanded}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={placement === 'rail' ? 'right' : 'bottom'}
          align="end"
          className="min-w-56"
        >
          {profile && (
            <>
              <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
                <span className="text-sm font-medium text-foreground">{profile.name}</span>
                <span className="text-xs text-muted-foreground">{profile.email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
            </>
          )}
          {!playground && (
            <DropdownMenuItem onSelect={onAccount}>
              <UserRound /> {t('nav.account')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={onTvMode}>
            <Tv /> {t('tv.title')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={toggleTheme}>
            <Contrast /> {t('theme.toggle')}
          </DropdownMenuItem>
          {!playground && (
            <DropdownMenuItem onSelect={() => setReleasesOpen(true)}>
              <Sparkles /> {t('releases.title')}
              {updateAvailable && <Badge className="ml-auto">{t('releases.update')}</Badge>}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <a
              href="https://github.com/JhonatanMedeiros/homora"
              target="_blank"
              rel="noopener noreferrer"
              data-playground-external="docs"
            >
              <ExternalLink /> GitHub
            </a>
          </DropdownMenuItem>
          <VersionMenuItem />
          {!playground && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onLogout}>
                <LogOut /> {t('app.logout')}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {!playground && (
        <ReleasesDialog
          open={releasesOpen}
          onOpenChange={setReleasesOpen}
          status={feed.status}
          releases={feed.releases}
          currentTag={installedTag}
          demo={feed.demo}
          retry={feed.retry}
        />
      )}
    </>
  );
}
