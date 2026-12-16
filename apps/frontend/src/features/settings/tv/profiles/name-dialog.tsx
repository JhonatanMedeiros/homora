import { useState, type FormEvent } from 'react';
import { Button } from '@homora/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@homora/ui/dialog';
import { Input } from '@homora/ui/input';
import { Label } from '@homora/ui/label';
import { NAME_MAX } from '@/features/workspace/tv/profiles/index';
import { t } from '@/i18n/index';

type Props = {
  title: string;
  initial: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
};

/** Asks for a profile name. Mounted only while asking, so it always starts from `initial`. */
export function NameDialog({ title, initial, onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) onSubmit(name.trim());
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-3" onSubmit={submit}>
          <Label htmlFor="tv-profile-name">{t('tvSetup.profiles.name')}</Label>
          <Input
            id="tv-profile-name"
            value={name}
            maxLength={NAME_MAX}
            autoFocus
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" className="self-end" disabled={!name.trim()}>
            {t('tvSetup.profiles.save')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
