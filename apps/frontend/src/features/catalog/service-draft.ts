import type { Service, ServiceInput } from '@homora/shared';
import { emptyService } from '@/lib/services';

const DRAFT_KEY = 'homora-service-draft';

/** The card fields typed in this tab; kept only until the form is saved or discarded. */
export function readDraft(id: number | null): ServiceInput | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as {
      id: number | null;
      form: ServiceInput;
    } | null;
    return stored && stored.id === id && typeof stored.form?.url === 'string' ? stored.form : null;
  } catch {
    return null;
  }
}
export function writeDraft(id: number | null, form: ServiceInput) {
  try {
    // An address carrying credentials is refused by the server, and is not stored here either.
    if (/\/\/[^/]*@/.test(form.url)) return;
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ id, form }));
  } catch {
    /* storage unavailable: the draft lasts as long as the form */
  }
}
export function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** The form for a card, or an empty one that allows private addresses when the instance does. */
export function serviceDraft(
  service: Service | undefined,
  allowPrivateDefault: boolean,
): ServiceInput {
  return service
    ? {
        name: service.name,
        url: service.url,
        alias: service.alias ?? null,
        category: service.category,
        description: service.description,
        icon: service.icon ?? '',
        position: service.position ?? 0,
        allowPrivate: service.allowPrivate === true,
        checkInsecure: service.checkInsecure === true,
        openTarget: service.openTarget ?? 'new-tab',
        checkType: service.checkType ?? 'http',
        checkInterval: service.checkInterval ?? null,
        expectedStatus: service.expectedStatus ?? null,
        checkPath: service.checkPath ?? null,
        checkUrl: service.checkUrl ?? null,
        checkMatch: service.checkMatch ?? null,
      }
    : { ...emptyService, allowPrivate: allowPrivateDefault };
}

/** A form a private-address default arrives for, while it is still untouched. */
export const seed = (current: ServiceInput) =>
  current.name || current.url || current.allowPrivate
    ? current
    : { ...current, allowPrivate: true };
