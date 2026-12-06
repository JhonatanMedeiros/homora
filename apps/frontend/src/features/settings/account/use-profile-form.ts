import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { t } from '@/i18n';
import type { Profile } from './account-model';
import { useAccountMutations } from './use-account-mutations';

/** The name and email being edited, and saving what changed, one change at a time. */
export function useProfileForm(
  profile: Profile,
  onChange: (profile: Profile) => void,
  onDone?: () => void,
) {
  const [current, setCurrent] = useState(profile);
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { saveProfile, changeEmail } = useAccountMutations();
  const nameChanged = name.trim() !== current.name;
  const emailChanged = email.trim().toLowerCase() !== current.email;
  const ready =
    !saving &&
    !!name.trim() &&
    !!email.trim() &&
    (nameChanged || emailChanged) &&
    (!emailChanged || password.length > 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSaving(true);
    let latest = current;
    let failure: string | undefined;
    if (nameChanged) {
      const result = await saveProfile(name);
      if (result.profile) latest = result.profile;
      else failure = result.error ?? t('account.profileFailed');
    }
    if (!failure && emailChanged) {
      const result = await changeEmail(email, password);
      if (result.profile) latest = result.profile;
      else failure = result.error ?? t('account.profileFailed');
    }
    setSaving(false);
    if (latest !== current) {
      setCurrent(latest);
      setName(latest.name);
      setEmail(latest.email);
      onChange(latest);
    }
    if (failure) {
      setError(failure);
      toast.error(failure);
      return;
    }
    setPassword('');
    toast.success(emailChanged ? t('account.emailChanged') : t('account.profileSaved'));
    onDone?.();
  }

  return {
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    error,
    saving,
    ready,
    emailChanged,
    submit,
  };
}
