import { useState } from 'react';
import { toast } from 'sonner';
import { IMAGE_MAX_BYTES, type Appearance } from '@homora/shared';
import { t } from '@/i18n/index';
import { apiError } from '@/i18n/api-errors';
import type { useAppearance } from './use-appearance';

type Store = ReturnType<typeof useAppearance>;

/** Saving, restoring and the background image, with the toast and the error each one ends in. */
export function useAppearanceActions(
  store: Pick<Store, 'save' | 'reset' | 'uploadImage' | 'removeImage'>,
  candidate: Appearance | null,
  blocked: boolean,
  setError: (message: string) => void,
) {
  const { save, reset, uploadImage, removeImage } = store;
  const [busy, setBusy] = useState<'save' | 'reset' | 'image' | null>(null);

  const submit = async () => {
    if (!candidate || blocked) return;
    setBusy('save');
    setError('');
    const result = await save(candidate);
    setBusy(null);
    if (result.ok) {
      toast.success(t('appearance.status.saved'));
    } else {
      const message = result.message || t('appearance.error');
      setError(message);
      toast.error(message);
    }
  };
  const send = async (file: File) => {
    if (file.size > IMAGE_MAX_BYTES) {
      setError(apiError({ code: 'image-too-large' }, t('appearance.error')));
      return;
    }
    setBusy('image');
    setError('');
    const result = await uploadImage(file);
    setBusy(null);
    if (result.ok) toast.success(t('appearance.imageSet'));
    else {
      const message = result.message || t('appearance.error');
      setError(message);
      toast.error(message);
    }
  };
  const dropImage = async () => {
    setBusy('image');
    setError('');
    const result = await removeImage();
    setBusy(null);
    if (result.ok) toast.success(t('appearance.imageRemoved'));
    else {
      const message = result.message || t('appearance.error');
      setError(message);
      toast.error(message);
    }
  };
  const restore = async () => {
    setBusy('reset');
    setError('');
    const result = await reset();
    setBusy(null);
    if (result.ok) toast.success(t('appearance.resetDone'));
    else {
      const message = result.message || t('appearance.error');
      setError(message);
      toast.error(message);
    }
  };

  return { busy, submit, send, dropImage, restore };
}
