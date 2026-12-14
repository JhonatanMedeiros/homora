/** Addresses of the knowledge screens, and the way back to where someone came from. */
export const KNOWLEDGE_PATH = '/manage/knowledge';

export const incidentPath = (incidentId: number) => `${KNOWLEDGE_PATH}/incidents/${incidentId}`;
export const resolutionPath = (id: number) => `${KNOWLEDGE_PATH}/memory/${id}`;
export const memoryPath = `${KNOWLEDGE_PATH}/memory`;
export const insightsPath = `${KNOWLEDGE_PATH}/insights`;
export const activityPath = `${KNOWLEDGE_PATH}/activity`;
export const libraryPath = KNOWLEDGE_PATH;
export const newRunbookPath = `${KNOWLEDGE_PATH}/runbooks/new`;
export const runbookPath = (id: number) => `${KNOWLEDGE_PATH}/runbooks/${id}`;
export const runPath = (id: number) => `${KNOWLEDGE_PATH}/runs/${id}`;
export const editRunbookPath = (id: number) => `${runbookPath(id)}/edit`;

export const withReturn = (path: string, from: string) =>
  `${path}${path.includes('?') ? '&' : '?'}from=${encodeURIComponent(from)}`;

/** Only a path inside Homora is followed: a link from elsewhere cannot send anyone away. */
export function returnPath(search: string, fallback: string): string {
  const from = new URLSearchParams(search).get('from');
  return from && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\')
    ? from
    : fallback;
}

/** The views reached from the tabs. */
export const LISTING_VIEWS = ['library', 'memory', 'insights', 'activity'] as const;
export type ListingViewName = (typeof LISTING_VIEWS)[number];
