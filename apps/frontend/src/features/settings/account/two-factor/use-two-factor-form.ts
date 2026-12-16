import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n/index';
import { failed, useTwoFactor } from './use-two-factor';

export type Stage =
  | { name: 'idle' }
  | { name: 'password'; action: 'enable' | 'disable' | 'regenerate' }
  | { name: 'setup'; uri: string; codes: string[] }
  | { name: 'codes'; codes: string[] };

/** Where the two-step setup stands, and what each step asks the server. */
export function useTwoFactorForm({
  enabled,
  startEnabling,
  onChanged,
  onLockedChange,
}: {
  enabled: boolean;
  startEnabling: boolean;
  onChanged: (enabled: boolean) => void;
  onLockedChange?: (locked: boolean) => void;
}) {
  const [stage, setStage] = useState<Stage>(
    startEnabling && !enabled ? { name: 'password', action: 'enable' } : { name: 'idle' },
  );
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const api = useTwoFactor();
  const locked = stage.name === 'setup' || stage.name === 'codes';
  useEffect(() => {
    onLockedChange?.(locked);
    return () => onLockedChange?.(false);
  }, [locked, onLockedChange]);

  const reset = (next?: Stage) => {
    setStage(next ?? { name: 'idle' });
    setPassword('');
    setCode('');
    setError('');
  };

  async function run(task: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  }

  const submitPassword = (event: FormEvent) => {
    event.preventDefault();
    if (stage.name !== 'password') return;
    const { action } = stage;
    void run(async () => {
      if (action === 'enable') {
        const result = await api.start(password);
        if (failed(result)) return setError(result.error);
        reset({ name: 'setup', uri: result.totpURI, codes: result.backupCodes });
      } else if (action === 'regenerate') {
        const result = await api.regenerate(password);
        if (failed(result)) return setError(result.error);
        reset({ name: 'codes', codes: result.backupCodes });
      } else {
        const result = await api.disable(password);
        if (failed(result)) return setError(result.error);
        reset();
        onChanged(false);
        toast.success(t('account.twoFactorDisabled'));
      }
    });
  };

  const submitCode = (event: FormEvent) => {
    event.preventDefault();
    if (stage.name !== 'setup') return;
    const { codes } = stage;
    void run(async () => {
      const result = await api.confirm(code.replaceAll(/\s+/g, ''));
      if (failed(result)) return setError(result.error);
      reset({ name: 'codes', codes });
      onChanged(true);
      toast.success(t('account.twoFactorEnabled'));
    });
  };

  return {
    stage,
    password,
    setPassword,
    code,
    setCode,
    error,
    busy,
    reset,
    submitPassword,
    submitCode,
  };
}
