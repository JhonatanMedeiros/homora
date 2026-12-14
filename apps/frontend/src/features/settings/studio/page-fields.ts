/** A look, field by field, in words. */
import type { OverrideField, ThemeSettings } from '@homora/shared';
import { t, type MessageKey } from '@/i18n';

export const FIELD_LABELS: Record<OverrideField, MessageKey> = {
  accent: 'appearance.accent',
  background: 'appearance.background',
  cardOpacity: 'appearance.cardOpacity',
  blur: 'appearance.blur',
  blurStrength: 'studio.blurStrength',
  surface: 'studio.surface',
  border: 'studio.border',
  radius: 'studio.radius',
  spacing: 'studio.spacing',
  wallpaper: 'studio.wallpaper',
};

export function fieldText(settings: ThemeSettings, field: OverrideField): string {
  switch (field) {
    case 'accent':
      return settings.accent === 'custom'
        ? (settings.customAccent ?? '')
        : t(`appearance.accent.${settings.accent}` as MessageKey);
    case 'background':
      return settings.background === 'custom'
        ? t('pageLook.gradient')
        : t(`appearance.background.${settings.background}` as MessageKey);
    case 'cardOpacity':
      return t('appearance.cardOpacityOption', { value: settings.cardOpacity });
    case 'blur':
      return t(settings.blur ? 'pageLook.on' : 'pageLook.off');
    case 'wallpaper':
      return t(settings.wallpaper ? 'pageLook.picture' : 'pageLook.noPicture');
    default:
      return t(`studio.${field}.${settings[field] ?? 'default'}` as MessageKey);
  }
}
