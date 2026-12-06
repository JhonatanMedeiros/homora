import type { ComponentProps } from 'react';
import { UserRound } from 'lucide-react';
import { Avatar, AvatarFallback } from '@homora/ui/avatar';
import { Button } from '@homora/ui/button';
import { initials, type Profile } from '@/features/settings/account/account-model';
import { t } from '@/i18n';

/** The round avatar that opens the menu, with a dot while an update is waiting. */
export function AccountMenuTrigger({
  profile,
  updateAvailable,
  ...props
}: Omit<ComponentProps<typeof Button>, 'children'> & {
  profile: Profile | null;
  updateAvailable: boolean;
}) {
  return (
    <Button
      {...props}
      variant="ghost"
      size="icon"
      aria-label={`${t('userMenu.label', { name: profile?.name ?? '' })}${updateAvailable ? ` · ${t('releases.update')}` : ''}`}
      className="relative size-11 rounded-full hover:bg-sidebar-accent hover:text-sidebar-accent-foreground aria-expanded:bg-sidebar-accent"
    >
      <Avatar className="size-8">
        <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
          {profile ? initials(profile.name) : <UserRound className="size-4" />}
        </AvatarFallback>
      </Avatar>
      {updateAvailable && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 size-2 rounded-full bg-primary"
        />
      )}
    </Button>
  );
}
