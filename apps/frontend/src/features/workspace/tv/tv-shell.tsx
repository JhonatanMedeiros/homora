import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { useShortcutsPreference } from '@/hooks/use-shortcuts-preference';
import { t } from '@/i18n';
import { tvKeyAction } from './keys';
import { TvControls, type TvRotation } from './tv-controls';
import { TvHelp } from './tv-help';
import { useFullscreen } from './presentation/index';
import { useIdleControls } from './presentation/index';
import { usePresentationScale } from './presentation/index';

type Props = {
  children: ReactNode;
  rotation?: TvRotation & { onJump: (index: number) => void };
  position?: ReactNode;
  /** Announcements above the screen: they never cover it. */
  banner?: ReactNode;
  /** How much darker than the dashboard's own appearance, for the night. */
  dim?: number;
  /** A few pixels of movement, within the safe margins. */
  shift?: string;
  onSettings?: () => void;
  onExit: () => void;
};

/**
 * The immersive surface of TV Mode: no navigation, editing or service launching, only the screen
 * and controls that leave when nobody is touching it. It keeps the dashboard's own appearance.
 */
export function TvShell(props: Props) {
  const { children, rotation, position, banner, dim, shift, onSettings, onExit } = props;
  const controls = useRef<HTMLDivElement>(null);
  const visible = useIdleControls(controls);
  const fullscreen = useFullscreen();
  const [singleKeys] = useShortcutsPreference();
  const [helpOpen, setHelpOpen] = useState(false);
  usePresentationScale();

  const handlers = useRef({ rotation, onSettings, onExit, fullscreen });
  useEffect(() => {
    handlers.current = { rotation, onSettings, onExit, fullscreen };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = tvKeyAction(event, singleKeys);
      if (!action) return;
      const now = handlers.current;
      if (action.type === 'previous') now.rotation?.onPrevious();
      else if (action.type === 'next') now.rotation?.onNext();
      else if (action.type === 'togglePause') now.rotation?.onTogglePause();
      else if (action.type === 'jump') now.rotation?.onJump(action.index);
      else if (action.type === 'fullscreen') now.fullscreen.toggle();
      else if (action.type === 'settings') now.onSettings?.();
      else if (action.type === 'help') setHelpOpen(true);
      else if (document.fullscreenElement) now.fullscreen.leave();
      else now.onExit();
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [singleKeys]);

  return (
    <div
      data-homora="tv"
      style={{ transform: shift }}
      className={cn(
        'fixed inset-0 flex flex-col gap-4 overflow-hidden pt-[max(env(safe-area-inset-top),3vmin)] pr-[max(env(safe-area-inset-right),3vmin)] pb-[max(env(safe-area-inset-bottom),3vmin)] pl-[max(env(safe-area-inset-left),3vmin)]',
        !visible && 'cursor-none',
      )}
    >
      {fullscreen.refused && (
        <p role="status" className="rounded-lg border bg-card p-2 text-sm">
          {t('tv.fullscreenRefused')}
        </p>
      )}
      {banner}
      <main aria-label={t('tv.stage')} className="relative flex min-h-0 flex-1 flex-col">
        {children}
      </main>
      <TvControls
        ref={controls}
        visible={visible}
        rotation={rotation}
        position={position}
        fullscreen={fullscreen}
        onSettings={onSettings}
        onHelp={() => setHelpOpen(true)}
        onExit={onExit}
      />
      {dim !== undefined && (
        <div
          aria-hidden="true"
          data-tv-dim={dim}
          className="pointer-events-none absolute inset-0 z-20"
          style={{ backdropFilter: `brightness(${1 - dim})` }}
        />
      )}
      <TvHelp open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}
