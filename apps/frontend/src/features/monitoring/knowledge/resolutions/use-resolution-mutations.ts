import { knowledge, knowledgeInsights, type ResolutionFields } from '@homora/contracts';
import { api, explained } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';
import { t } from '@/i18n/index';

const AFFECTED = [
  knowledge.incident,
  knowledge.resolution,
  knowledge.resolutions,
  knowledge.documented,
  knowledge.undocumented,
  knowledge.monitors,
  knowledge.similar,
  knowledgeInsights.summary,
  knowledgeInsights.changes,
];

export type ResolutionTarget = { incidentId: number } | { id: number; version: number };

export const useSaveResolution = (onSuccess: () => void) =>
  useApiMutation(
    ({ target, fields }: { target: ResolutionTarget; fields: ResolutionFields }) =>
      explained(
        'id' in target
          ? api.request(knowledge.updateResolution, {
              params: { id: target.id },
              body: { ...fields, version: target.version },
            })
          : api.request(knowledge.createResolution, {
              body: { ...fields, incidentId: target.incidentId },
            }),
        t('knowledge.saveError'),
      ),
    { invalidates: AFFECTED, onSuccess },
  );

export const useDeleteResolution = (onSuccess: () => void) =>
  useApiMutation(
    (id: number) =>
      explained(
        api.request(knowledge.removeResolution, { params: { id } }),
        t('knowledge.deleteError'),
      ),
    { invalidates: AFFECTED, onSuccess },
  );
