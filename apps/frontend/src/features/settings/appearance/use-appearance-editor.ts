import { useIsMobile } from '@/hooks/use-mobile';
import { useTheme } from '@/hooks/use-theme';
import { useAppearance } from './use-appearance';
import { useAppearanceActions } from './use-appearance-actions';
import { useAppearanceDraft } from './use-appearance-draft';

/** Everything the appearance settings need: the saved look, the draft being edited and what saves it. */
export function useAppearanceEditor() {
  const { appearance: saved, failed, save, reset, uploadImage, removeImage } = useAppearance();
  const phone = useIsMobile();
  const { theme } = useTheme();
  const draft = useAppearanceDraft(saved);
  const actions = useAppearanceActions(
    { save, reset, uploadImage, removeImage },
    draft.candidate,
    draft.blocked,
    draft.setError,
  );
  return { saved, failed, phone, theme, ...draft, ...actions };
}
