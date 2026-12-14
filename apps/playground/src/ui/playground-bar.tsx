import { useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Compass,
  FlaskConical,
  Globe,
  Info,
  Layers,
  Link2,
  TriangleAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { useI18n } from '@/i18n';
import type { ControllerSnapshot, PlaygroundController } from '../engine/controller';
import { pt, type PlaygroundMessageKey } from '../i18n';
import type { ScenarioId } from '../types';
import { canonicalPlaygroundUrl, installGuideUrl } from './links';
import { PrivacyDialog, ResetControls, ScenarioDialog, SimulateMonitorDialog } from './dialogs';

async function copyCanonicalLink() {
  const url = canonicalPlaygroundUrl();
  try {
    await navigator.clipboard.writeText(url);
    toast.success(pt('pg.shareCopied'));
  } catch {
    toast.error(pt('pg.shareFailed'));
  }
}

export function PlaygroundBar({
  controller,
  snapshot,
  simulateOpen,
  onSimulateOpenChange,
  onStartTour,
  onScenarioChanged,
}: {
  controller: PlaygroundController;
  snapshot: ControllerSnapshot;
  simulateOpen: boolean;
  onSimulateOpenChange: (open: boolean) => void;
  onStartTour: () => void;
  onScenarioChanged: () => void;
}) {
  const { locale, setLocale } = useI18n();
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const scenarioBtnRef = useRef<HTMLButtonElement>(null);
  const simulateBtnRef = useRef<HTMLButtonElement>(null);
  const privacyBtnRef = useRef<HTMLButtonElement>(null);

  const scenarioName = pt(`pg.scenario.${snapshot.scenarioId}.name` as PlaygroundMessageKey);
  const nextLocale = locale === 'pt-BR' ? 'en' : 'pt-BR';

  const handleSelectScenario = async (id: ScenarioId) => {
    await controller.switchScenario(id);
    onScenarioChanged();
  };

  const warningText =
    snapshot.storageHealth === 'memory-only'
      ? pt('pg.storageMemoryDetail')
      : snapshot.storageWarning === 'corrupted'
        ? pt('pg.storageCorrupted')
        : snapshot.storageWarning === 'reset-other-tab'
          ? pt('pg.storageResetOtherTab')
          : null;

  return (
    <div
      role="region"
      aria-label={pt('pg.regionLabel')}
      data-homora="playground-bar"
      className="border-b bg-sidebar text-sidebar-foreground"
    >
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 sm:gap-2 sm:px-4 md:px-6">
        <Badge
          variant="secondary"
          className="gap-1.5 border border-primary/30 bg-primary/15 px-2 py-0.5 text-xs font-medium text-accent-text"
        >
          <FlaskConical aria-hidden="true" className="size-3.5" />
          <span className="hidden sm:inline">{pt('pg.badge')}</span>
          <span className="sm:hidden">{pt('pg.badgeShort')}</span>
        </Badge>

        <Button
          ref={scenarioBtnRef}
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2 text-xs sm:px-2.5 pointer-coarse:min-h-11"
          onClick={() => setScenarioOpen(true)}
        >
          <Layers aria-hidden="true" className="size-3.5" />
          <span>{scenarioName}</span>
        </Button>

        <Button
          ref={simulateBtnRef}
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 px-2 text-xs sm:px-2.5 pointer-coarse:min-h-11"
          onClick={() => onSimulateOpenChange(true)}
        >
          <Activity aria-hidden="true" className="size-3.5" />
          <span>{pt('pg.simulate')}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 text-xs sm:px-2.5 pointer-coarse:min-h-11"
          onClick={onStartTour}
        >
          <Compass aria-hidden="true" className="size-3.5" />
          <span>{snapshot.tourDismissed ? pt('pg.tourRestart') : pt('pg.tour')}</span>
        </Button>

        <div className="flex flex-wrap items-center gap-1 sm:ml-auto sm:gap-1.5">
          <ResetControls
            scenarioId={snapshot.scenarioId}
            onResetScenario={async () => {
              await controller.resetCurrentScenario();
              onScenarioChanged();
            }}
            onClearAll={async () => {
              await controller.clearAllData();
              onScenarioChanged();
            }}
          />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2 text-xs sm:px-2.5 pointer-coarse:min-h-11"
            onClick={() => void copyCanonicalLink()}
          >
            <Link2 aria-hidden="true" className="size-3.5" />
            <span className="hidden lg:inline">{pt('pg.share')}</span>
            <span className="sr-only lg:hidden">{pt('pg.share')}</span>
          </Button>

          <Button
            ref={privacyBtnRef}
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2 text-xs sm:px-2.5 pointer-coarse:min-h-11"
            onClick={() => setPrivacyOpen(true)}
          >
            <Info aria-hidden="true" className="size-3.5" />
            <span className="hidden lg:inline">{pt('pg.privacy')}</span>
            <span className="sr-only lg:hidden">{pt('pg.privacy')}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={nextLocale === 'pt-BR' ? 'Português (Brasil)' : 'English'}
            className="h-8 gap-1 px-1.5 font-mono text-xs sm:px-2 pointer-coarse:min-h-11"
            onClick={() => setLocale(nextLocale)}
          >
            <Globe aria-hidden="true" className="size-3.5" />
            <span>{locale === 'pt-BR' ? 'PT' : 'EN'}</span>
          </Button>

          <Button
            asChild
            size="sm"
            className="h-8 gap-1.5 px-2 text-xs sm:px-2.5 pointer-coarse:min-h-11"
          >
            <a
              href={installGuideUrl(locale)}
              target="_blank"
              rel="noopener noreferrer"
              data-playground-external="docs"
            >
              <BookOpen aria-hidden="true" className="size-3.5" />
              <span>{pt('pg.install')}</span>
            </a>
          </Button>
        </div>
      </div>

      {warningText && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-warning/30 bg-warning/10 px-3 py-1.5 text-xs text-foreground sm:px-4 md:px-6"
        >
          <span className="inline-flex items-center gap-1.5">
            <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
            <span>{warningText}</span>
          </span>
          {snapshot.storageHealth !== 'memory-only' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs pointer-coarse:min-h-11"
              onClick={controller.clearWarning}
            >
              {pt('pg.close')}
            </Button>
          )}
        </div>
      )}

      <ScenarioDialog
        open={scenarioOpen}
        onOpenChange={setScenarioOpen}
        activeScenario={snapshot.scenarioId}
        onSelect={(id) => void handleSelectScenario(id)}
        returnFocusRef={scenarioBtnRef}
      />
      <SimulateMonitorDialog
        open={simulateOpen}
        onOpenChange={onSimulateOpenChange}
        controller={controller}
        clockPaused={snapshot.clockPaused}
        returnFocusRef={simulateBtnRef}
      />
      <PrivacyDialog
        open={privacyOpen}
        onOpenChange={setPrivacyOpen}
        returnFocusRef={privacyBtnRef}
      />
    </div>
  );
}
