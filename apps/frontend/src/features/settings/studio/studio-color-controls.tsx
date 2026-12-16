import { useState } from 'react';
import { isHexColor, suggestReadable, type Appearance, type ThemeSettings } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { AppearanceColors } from '../appearance-colors';
import { ContrastProblems } from '../appearance-notices';
import { StudioGradientControls } from './studio-gradient-controls';
import type { Studio } from './use-studio';

/** The accent with its HEX field, which keeps what is being typed until it is a color. */
function StudioColors({ studio }: { studio: Studio }) {
  const { draft, patch } = studio;
  const { theme } = useTheme();
  const saved = draft.customAccent ?? '';
  const [text, setText] = useState(saved);
  const [shown, setShown] = useState(saved);
  // Undo, redo and a preset change the color behind the field.
  if (saved !== shown) {
    setShown(saved);
    setText(saved);
  }
  return (
    <AppearanceColors
      draft={draft}
      customBackground
      hexText={text}
      hexValid={isHexColor(text)}
      theme={theme}
      onChange={(change) => patch(change)}
      onHexChange={(next) => {
        setText(next);
        if (isHexColor(next)) patch({ customAccent: next.toLowerCase() }, 'accent-hex');
      }}
      onHexEdit={() => {}}
    />
  );
}

/** Why the draft cannot be saved, with the smallest change that would make it readable. */
function StudioProblems({ studio }: { studio: Studio }) {
  if (studio.problems.length === 0) return null;
  const suggestion = suggestReadable(studio.draftAppearance);
  const apply = ({ image, ...visual }: Partial<Appearance>) => {
    const wallpaper = studio.draft.wallpaper;
    studio.patch({
      ...(visual as Partial<ThemeSettings>),
      ...(image && wallpaper ? { wallpaper: { ...wallpaper, dim: image.dim } } : {}),
    });
  };
  return (
    <div>
      <ContrastProblems problems={studio.problems} />
      <div className="px-4 pb-4">
        {suggestion ? (
          <Button
            type="button"
            variant="outline"
            className="pointer-coarse:h-11"
            onClick={() => apply(suggestion)}
          >
            {t('studio.suggest')}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{t('studio.noSuggestion')}</p>
        )}
      </div>
    </div>
  );
}

/** Accent, background and the gradient of one's own, with what keeps them from being saved. */
export function StudioColorControls({ studio }: { studio: Studio }) {
  const { draft, patch } = studio;
  return (
    <>
      <StudioColors studio={studio} />
      {draft.customBackground && (
        <StudioGradientControls
          value={draft.customBackground}
          onChange={(customBackground, tag) => patch({ customBackground }, tag)}
        />
      )}
      <StudioProblems studio={studio} />
    </>
  );
}
