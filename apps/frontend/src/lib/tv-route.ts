export const TV_PATH = '/tv';

/** The dashboard view shown before TV Mode, in memory only: leaving TV Mode goes back to it. */
let lastPlace = '/';
export const rememberPlace = (path: string) => {
  lastPlace = path;
};
export const placeToReturnTo = () => lastPlace;
