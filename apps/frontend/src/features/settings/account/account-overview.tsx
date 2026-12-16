import { Badge } from '@homora/ui/badge';
import { Avatar, AvatarFallback } from '@homora/ui/avatar';
import { Button } from '@homora/ui/button';
import { Card, CardContent } from '@homora/ui/card';
import { t } from '@/i18n';
import { initials, type Profile } from './account-model';

/** Who is signed in, with one compact row and the way to edit it. */
export function IdentityCard({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar className="size-12 text-base">
            <AvatarFallback className="bg-primary/15 font-semibold text-accent-text">
              {initials(profile.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl leading-tight font-semibold break-words">{profile.name}</h2>
              <Badge variant="secondary">{t('account.admin')}</Badge>
            </div>
            <p className="font-mono text-sm break-all text-muted-foreground">{profile.email}</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onEdit}>
          {t('account.editProfile')}
        </Button>
      </CardContent>
    </Card>
  );
}

export type Protection = {
  /** Which protection this row describes. */
  id: 'password' | 'twoFactor' | 'passkeys';
  label: string;
  active: boolean;
  /** Status text shown next to the label, so the state never relies on color alone. */
  status: string;
  /** Offered while the protection is off. */
  action?: { label: string; onClick: () => void };
};
