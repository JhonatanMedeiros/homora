import { en as studio } from './studio.en';
import { en as themes } from './themes.en';
import { en as wallpapers } from './wallpapers.en';

/** The text of the Theme Studio, the theme catalog and the wallpapers. */
export const en = { ...studio, ...themes, ...wallpapers } as const;
