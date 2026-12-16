import type { ComponentProps } from 'react';
import { UserRound } from 'lucide-react';
import { Avatar, AvatarFallback } from '@homora/ui/avatar';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { initials, type Profile } from '@/features/settings/account/account-model';
import { t } from '@/i18n/index';

/** The avatar that opens the account menu, showing the name beside it in an expanded sidebar. */
export function AccountMenuTrigger({
  profile,
  updateAvailable,
  expanded = false,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children'> & {
  profile: Profile | null;
  updateAvailable: boolean;
  expanded?: boolean;
}) {
  const label = `${t('userMenu.label', { name: profile?.name ?? '' })}${updateAvailable ? ` · ${t('releases.update')}` : ''}`;
  return (
    <Button
      {...props}
      variant="ghost"
      size={expanded ? 'default' : 'icon'}
      aria-label={label}
      className={cn(
        'relative hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-expanded:bg-sidebar-accent',
        expanded
          ? 'h-10 min-w-0 flex-1 justify-start gap-2.5 rounded-md px-2 font-medium'
          : 'size-11 rounded-full',
        className,
      )}
    >
      <Avatar className={expanded ? 'size-7 shrink-0' : 'size-8'}>
        <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
          {profile ? initials(profile.name) : <UserRound className="size-4" />}
        </AvatarFallback>
      </Avatar>
      {expanded && (
        <span className="min-w-0 flex-1 truncate text-left text-sm text-sidebar-foreground">
          {profile?.name ?? t('nav.account')}
        </span>
      )}
      {updateAvailable && (
        <span
          aria-hidden="true"
          className={cn(
            'size-2 shrink-0 rounded-full bg-primary',
            expanded ? 'ml-auto' : 'absolute top-1 right-1',
          )}
        />
      )}
    </Button>
  );
}
