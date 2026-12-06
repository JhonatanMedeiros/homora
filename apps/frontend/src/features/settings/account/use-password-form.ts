import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n';
import { useAccountMutations } from './use-account-mutations';

/** The fields of the change-password form and what happens when it is submitted. */
export function usePasswordForm(onChanged: () => void) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { changePassword } = useAccountMutations();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (next !== confirm) {
      setError(t('account.mismatch'));
      return;
    }
    setSaving(true);
    const errorMessage = await changePassword({
      currentPassword: current,
      newPassword: next,
      revokeOthers,
    });
    setSaving(false);
    if (errorMessage) {
      setError(errorMessage);
      toast.error(errorMessage);
      return;
    }
    setCurrent('');
    setNext('');
    setConfirm('');
    toast.success(t('account.passwordChanged'));
    onChanged();
  }

  return {
    current,
    setCurrent,
    next,
    setNext,
    confirm,
    setConfirm,
    revokeOthers,
    setRevokeOthers,
    error,
    saving,
    submit,
  };
}
