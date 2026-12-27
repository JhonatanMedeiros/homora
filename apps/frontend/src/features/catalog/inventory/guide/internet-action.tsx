import { useId, useState } from 'react';
import { isPrivateHost } from '@homora/utils';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { FormError } from '@/components/form-error';
import { HourStrip, useWatchInternet } from '@/features/monitoring/network/index';
import { t } from '@/i18n';

/** Public resolvers that answer a ping. A person picks one; Homora never adds it alone. */
const HOSTS = ['1.1.1.1', '8.8.8.8', '9.9.9.9'];

export function InternetAction({ done }: { done: boolean }) {
  const [choice, setChoice] = useState(HOSTS[0]!);
  const [typed, setTyped] = useState('');
  const watch = useWatchInternet();
  const id = useId();
  if (done) return <HourStrip />;
  const other = choice === 'other';
  const host = other ? typed.trim().replace(/^https?:\/\//u, '') : choice;
  const local = host !== '' && isPrivateHost(`http://${host}`);
  return (
    <form
      className="flex flex-col items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        watch.mutate(host);
      }}
    >
      <p id={`${id}-choice`} className="m-0 text-sm font-medium">
        {t('netguide.internet.which')}
      </p>
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={2}
        className="flex-wrap"
        aria-labelledby={`${id}-choice`}
        value={choice}
        onValueChange={(value) => value && setChoice(value)}
      >
        {HOSTS.map((item) => (
          <ToggleGroupItem key={item} value={item} className="px-3 font-mono">
            {item}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value="other" className="px-3">
          {t('netguide.internet.other')}
        </ToggleGroupItem>
      </ToggleGroup>
      {other ? (
        <Field className="max-w-sm">
          <FieldLabel htmlFor={id}>{t('netguide.internet.address')}</FieldLabel>
          <Input
            id={id}
            value={typed}
            maxLength={253}
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={local}
            aria-describedby={local ? `${id}-local` : undefined}
            onChange={(event) => setTyped(event.target.value)}
          />
        </Field>
      ) : null}
      {local ? <FormError id={`${id}-local`}>{t('netguide.internet.local')}</FormError> : null}
      {watch.error ? <FormError>{watch.error.message}</FormError> : null}
      <Button
        type="submit"
        className="pointer-coarse:h-11"
        disabled={watch.isPending || host === '' || local}
      >
        {watch.isPending ? <Spinner data-icon="inline-start" /> : null}
        {t('netguide.internet.action')}
      </Button>
    </form>
  );
}
