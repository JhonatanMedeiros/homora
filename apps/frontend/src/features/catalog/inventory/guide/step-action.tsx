import { LoadErrorAlert } from '@/components/load-error-alert';
import { DetailsSkeleton } from '@/components/skeletons';
import { t } from '@/i18n';
import { DevicesAction, NamesAction } from './device-actions';
import { EntryAction } from './entry-action';
import { HouseAction } from './house-action';
import { InternetAction } from './internet-action';
import { SourceAction } from './source-action';
import type { GuideSources, GuideStep } from './use-guide';

type Props = { step: GuideStep; from: GuideSources; skipping: boolean; onSkip: () => void };

/** The steps that depend on what the connected sources report. */
function FromSources({ step, from, skipping, onSkip }: Props) {
  if (from.failed) return <LoadErrorAlert message={t('netdev.loadError')} onRetry={from.retry} />;
  if (!from.known) return <DetailsSkeleton label={t('common.loading')} />;
  if (step.id === 'source')
    return <SourceAction sources={from.sources} onWithout={onSkip} skipping={skipping} />;
  if (step.id === 'devices') return <DevicesAction sources={from.sources} done={step.done} />;
  return <NamesAction sources={from.sources} waiting={from.waiting} />;
}

/** The one thing to do in a step. */
export function StepAction(props: Props) {
  const { id, done } = props.step;
  if (id === 'internet') return <InternetAction done={done} />;
  if (id === 'entry') return <EntryAction done={done} />;
  if (id === 'house') return <HouseAction done={done} />;
  return <FromSources {...props} />;
}
