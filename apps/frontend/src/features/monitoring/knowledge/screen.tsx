import type { NavigateFunction, Params } from 'react-router';
import { IncidentKnowledgeView } from './incident-context/index';
import { ListingScreen } from './listing-screen';
import {
  libraryPath,
  memoryPath,
  resolutionPath,
  runbookPath,
  type ListingViewName,
} from './paths';
import { RunView } from './runs/index';
import { SolutionRunbook } from './resolutions/index';
import { ResolutionView } from './resolutions/index';
import { EditRunbook, NewRunbook } from './runbook-editor/index';
import { RunbookView } from './runbooks/index';

export type KnowledgeViewName =
  | ListingViewName
  | 'resolution'
  | 'incident'
  | 'runbook'
  | 'new-runbook'
  | 'edit-runbook'
  | 'run'
  | 'solution-runbook';

type Props = { view: KnowledgeViewName; params: Params; navigate: NavigateFunction };

/** The screen a knowledge address shows. */
export function KnowledgeScreen({ view, params, navigate }: Props) {
  const id = Number(params.id ?? params.incidentId ?? 0);
  const go = (path: string) => void navigate(path, { replace: true });
  if (view === 'incident') return <IncidentKnowledgeView incidentId={id} />;
  if (view === 'resolution') return <ResolutionView id={id} onDeleted={() => go(memoryPath)} />;
  if (view === 'runbook') return <RunbookView id={id} onDeleted={() => go(libraryPath)} />;
  if (view === 'solution-runbook')
    return (
      <SolutionRunbook
        resolutionId={id}
        onSaved={(saved) => go(runbookPath(saved.id))}
        onCancel={() => go(resolutionPath(id))}
      />
    );
  if (view === 'run')
    return <RunView id={id} onDeleted={(run) => go(runbookPath(run.runbookId))} />;
  if (view === 'edit-runbook')
    return (
      <EditRunbook
        id={id}
        onSaved={() => go(runbookPath(id))}
        onCancel={() => go(runbookPath(id))}
      />
    );
  if (view === 'new-runbook')
    return (
      <NewRunbook onSaved={(saved) => go(runbookPath(saved.id))} onCancel={() => go(libraryPath)} />
    );
  return <ListingScreen view={view} />;
}
