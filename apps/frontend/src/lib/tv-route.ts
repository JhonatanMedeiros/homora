export const TV_PATH = '/tv';

/** The dashboard view shown before TV Mode, in memory only: leaving TV Mode goes back to it. */
let lastPlace = '/';
export const rememberPlace = (path: string) => {
  lastPlace = path;
};
export const placeToReturnTo = () => lastPlace;

/**
 * The page asked to be presented right away. In memory only, and taken once: a reload of TV Mode
 * goes back to the profile picker.
 */
let presented: number | null = null;
export const presentPage = (pageId: number) => {
  presented = pageId;
};
export const presentedPage = () => presented;
export const clearPresentedPage = () => {
  presented = null;
};
