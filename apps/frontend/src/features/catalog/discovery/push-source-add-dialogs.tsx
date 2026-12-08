import { Check } from 'lucide-react';
import { Button } from '@homora/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { CopyButton } from '@/components/copy-button';
import { t } from '@/i18n';
import type { usePushSources } from './use-push-sources';

type State = ReturnType<typeof usePushSources>;

/** Naming a new push source, and then showing its token once. */
export function PushSourceAddDialogs({
  adding,
  setAdding,
  name,
  setName,
  busy,
  createSource,
  token,
  setToken,
}: Pick<
  State,
  'adding' | 'setAdding' | 'name' | 'setName' | 'busy' | 'createSource' | 'token' | 'setToken'
>) {
  return (
    <>
      <Dialog
        open={adding}
        onOpenChange={(open) => {
          setAdding(open);
          if (!open) setName('');
        }}
      >
        <DialogContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void createSource();
            }}
          >
            <DialogHeader>
              <DialogTitle>{t('push.addTitle')}</DialogTitle>
              <DialogDescription>{t('push.addHint')}</DialogDescription>
            </DialogHeader>
            <Field>
              <FieldLabel htmlFor="push-name">{t('push.name')}</FieldLabel>
              <Input
                id="push-name"
                value={name}
                maxLength={80}
                required
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                {t('push.cancel')}
              </Button>
              <Button disabled={busy || !name.trim()} type="submit">
                {busy && <Spinner data-icon="inline-start" />}
                {t('push.create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={token !== null} onOpenChange={() => {}}>
        <DialogContent
          showCloseButton={false}
          onEscapeKeyDown={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{t('push.tokenTitle', { name: token?.name ?? '' })}</DialogTitle>
            <DialogDescription>{t('push.token')}</DialogDescription>
          </DialogHeader>
          <code className="rounded-md border bg-background p-3 font-mono text-sm break-all select-all">
            {token?.value}
          </code>
          <DialogFooter>
            <CopyButton
              text={token?.value ?? ''}
              label={t('push.tokenCopy')}
              doneLabel={t('push.tokenCopied')}
            />
            <Button type="button" onClick={() => setToken(null)}>
              <Check data-icon="inline-start" />
              {t('push.dismiss')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
