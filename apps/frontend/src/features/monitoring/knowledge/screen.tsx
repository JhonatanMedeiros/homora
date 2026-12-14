import type { NavigateFunction, Params } from 'react-router';
import { IncidentKnowledgeView } from './incident-view';
import { LibraryView } from './library-view';
import { MemoryView } from './memory-view';
import { libraryPath, memoryPath, resolutionPath, runbookPath } from './paths';
import { RunView } from './run-view';
import { SolutionRunbook } from './solution-runbook';
import { ResolutionView } from './resolution-view';
import { EditRunbook, NewRunbook } from './runbook-editor';
import { RunbookView } from './runbook-view';

export type KnowledgeViewName =
  | 'library'
  | 'memory'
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
  if (view === 'library') return <LibraryView />;
  if (view === 'memory') return <MemoryView />;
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
  return (
    <NewRunbook onSaved={(saved) => go(runbookPath(saved.id))} onCancel={() => go(libraryPath)} />
  );
}
