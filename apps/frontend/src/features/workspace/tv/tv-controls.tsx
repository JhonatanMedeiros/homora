import {
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Maximize,
  Minimize,
  Pause,
  Play,
  Settings2,
  X,
} from 'lucide-react';
import type { ComponentProps, ReactNode, Ref } from 'react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

/** What the rotation offers the controls; absent while there is a single screen to show. */
export type TvRotation = {
  paused: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onTogglePause: () => void;
};

type Props = {
  ref: Ref<HTMLDivElement>;
  visible: boolean;
  rotation?: TvRotation;
  /** Where the presentation is, such as "Services · 2 of 4". */
  position?: ReactNode;
  fullscreen: { supported: boolean; active: boolean; toggle: () => void };
  onSettings?: () => void;
  onHelp: () => void;
  onExit: () => void;
};

function Action({ label, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      aria-label={label}
      title={label}
      {...props}
    />
  );
}

/**
 * The bar of the presentation. Hidden it stays in the tab order: Tab brings it back with focus on
 * the control reached.
 */
export function TvControls({
  ref,
  visible,
  rotation,
  position,
  fullscreen,
  onSettings,
  onHelp,
  onExit,
}: Props) {
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={t('tv.controls')}
      className={cn(
        'absolute bottom-[max(env(safe-area-inset-bottom),2vmin)] left-1/2 z-30 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-xl border bg-popover p-1 text-popover-foreground transition-opacity duration-300 motion-reduce:transition-none',
        !visible && 'pointer-events-none opacity-0',
      )}
    >
      {rotation && (
        <>
          <Action label={t('tv.previous')} onClick={rotation.onPrevious}>
            <ChevronLeft />
          </Action>
          <Action
            label={rotation.paused ? t('tv.resume') : t('tv.pause')}
            onClick={rotation.onTogglePause}
          >
            {rotation.paused ? <Play /> : <Pause />}
          </Action>
          <Action label={t('tv.next')} onClick={rotation.onNext}>
            <ChevronRight />
          </Action>
        </>
      )}
      {position && (
        // A phone has no room for it between the buttons: it takes a line of its own.
        <span className="flex items-center justify-center gap-2 px-2 text-center text-sm tabular-nums max-sm:order-last max-sm:basis-full">
          <span>{position}</span>
          {rotation?.paused && (
            <span className="rounded bg-warning/15 px-1.5 py-0.5 text-xs font-medium text-warning">
              {t('tv.paused')}
            </span>
          )}
        </span>
      )}
      <span aria-hidden="true" className="mx-0.5 hidden h-5 w-px bg-border sm:block" />
      {fullscreen.supported && (
        <Action
          label={fullscreen.active ? t('tv.fullscreenExit') : t('tv.fullscreen')}
          onClick={fullscreen.toggle}
        >
          {fullscreen.active ? <Minimize /> : <Maximize />}
        </Action>
      )}
      {onSettings && (
        <Action label={t('tv.settings')} onClick={onSettings}>
          <Settings2 />
        </Action>
      )}
      <Action label={t('tv.help')} onClick={onHelp}>
        <CircleHelp />
      </Action>
      <Action label={t('tv.exit')} onClick={onExit}>
        <X />
      </Action>
    </div>
  );
}
