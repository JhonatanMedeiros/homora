import { type LinkColor } from '@homora/shared';
import { type MessageKey } from '@/i18n';

export const SUGGESTION_KEY: Record<string, MessageKey> = {
  public: 'linkType.suggest.public',
  lan: 'linkType.suggest.lan',
  admin: 'linkType.suggest.admin',
  docs: 'linkType.suggest.docs',
};

export const COLOR_KEY: Record<LinkColor, MessageKey> = {
  neutral: 'linkColor.neutral',
  ember: 'linkColor.ember',
  green: 'linkColor.green',
  blue: 'linkColor.blue',
  violet: 'linkColor.violet',
  pink: 'linkColor.pink',
  teal: 'linkColor.teal',
  yellow: 'linkColor.yellow',
};
