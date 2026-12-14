import { useState, type FormEvent } from 'react';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { parseThemeName } from '@homora/shared';
import { t } from '@/i18n';
import { ThemeNameField } from './theme-name-field';

type Props = {
  title: string;
  description?: string;
  confirm: string;
  initial: string;
  /** Whether another theme already has this name. */
  taken: (name: string) => boolean;
  /** A refusal from the server, shown here because the dialog covers the rest. */
  error: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
};

export function ThemeNameDialog(props: Props) {
  const [value, setValue] = useState(props.initial);
  const name = parseThemeName(value);
  const problem = name ? (props.taken(name) ? t('themes.nameTaken') : '') : t('themes.nameInvalid');
  function submit(event: FormEvent) {
    event.preventDefault();
    if (name && !problem) props.onSubmit(name);
  }
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent showCloseButton={false}>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{props.title}</DialogTitle>
            {props.description && <DialogDescription>{props.description}</DialogDescription>}
          </DialogHeader>
          <ThemeNameField
            id="theme-name"
            value={value}
            problem={problem || props.error}
            onChange={setValue}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="pointer-coarse:h-11"
              onClick={props.onClose}
            >
              {t('themes.cancel')}
            </Button>
            <Button type="submit" className="pointer-coarse:h-11" disabled={Boolean(problem)}>
              {props.confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
