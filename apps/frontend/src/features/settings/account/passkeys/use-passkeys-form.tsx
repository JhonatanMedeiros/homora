import { useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  failed,
  passkeyAvailability,
  usePasskeyOrigins,
  usePasskeys,
  type Passkey,
} from '../use-passkeys';
import { t } from '@/i18n/index';

export type Stage =
  | { name: 'idle' }
  | { name: 'add' }
  | { name: 'rename'; id: string }
  | { name: 'remove'; id: string };

export const label = (passkey: Passkey, index: number) =>
  passkey.name || t('account.passkeyDefaultName', { number: index + 1 });

/**
 * Passkeys for signing in. Adding and removing ask for the password again; the browser then asks
 * for the fingerprint, face or PIN. The feature explains itself when the browser or the address
 * cannot use passkeys instead of failing late.
 */

/** The state and actions of PasskeysForm. */
export function usePasskeysForm({
  twoFactorEnabled,
  onChanged,
  onCountChange,
  embedded = false,
  startAdding = false,
}: {
  twoFactorEnabled: boolean;
  /** A passkey was removed; the server ended the other sessions. */
  onChanged?: () => void;
  /** The number of passkeys, once known and after every change. */
  onCountChange?: (count: number) => void;
  /** Inside a dialog that already shows the title. */
  embedded?: boolean;
  /** Opens straight at the add step, for a button that already said so. */
  startAdding?: boolean;
}) {
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const [stage, setStage] = useState<Stage>(startAdding ? { name: 'add' } : { name: 'idle' });
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const api = usePasskeys();
  const origins = usePasskeyOrigins();
  const availability = origins ? passkeyAvailability(origins) : null;

  const listPasskeys = useRef(api.list);
  useEffect(() => {
    listPasskeys.current = api.list;
  });
  useEffect(() => {
    let active = true;
    void listPasskeys.current().then((result) => {
      if (!active) return null;
      if (failed(result)) setError(result.error);
      else setPasskeys(result);
      return null;
    });
    return () => {
      active = false;
    };
  }, []);

  const count = passkeys?.length;
  useEffect(() => {
    if (count !== undefined) onCountChange?.(count);
  }, [count, onCountChange]);

  const reset = (next?: Stage) => {
    setStage(next ?? { name: 'idle' });
    setName('');
    setPassword('');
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

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (stage.name === 'idle') return;
    const current = stage;
    void run(async () => {
      if (current.name === 'add') {
        const result = await api.add(password, name.trim());
        if (failed(result)) return setError(result.error);
        setPasskeys((list) => [...(list ?? []), result]);
        reset();
        toast.success(t('account.passkeyAddedToast'));
      } else if (current.name === 'rename') {
        const result = await api.rename(current.id, name.trim());
        if (failed(result)) return setError(result.error);
        setPasskeys((list) => list?.map((item) => (item.id === result.id ? result : item)) ?? null);
        reset();
        toast.success(t('account.passkeyRenamed'));
      } else {
        const result = await api.remove(current.id, password);
        if (failed(result)) return setError(result.error);
        setPasskeys((list) => list?.filter((item) => item.id !== current.id) ?? null);
        reset();
        toast.success(t('account.passkeyRemoved'));
        onChanged?.();
      }
    });
  };

  const target = stage.name === 'rename' || stage.name === 'remove' ? stage.id : null;
  const targetIndex = passkeys?.findIndex((item) => item.id === target) ?? -1;
  const targetName = passkeys && targetIndex >= 0 ? label(passkeys[targetIndex]!, targetIndex) : '';

  return {
    twoFactorEnabled,
    embedded,
    passkeys,
    stage,
    name,
    setName,
    password,
    setPassword,
    error,
    busy,
    origins,
    availability,
    count,
    reset,
    submit,
    targetName,
  };
}
