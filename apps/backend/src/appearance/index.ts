// Public interface of the appearance capability; other folders import only from here.
export { type AppearanceStore, createAppearance } from './appearance.js';
export {
  type BackgroundStore,
  ImageRejected,
  createBackgroundStore,
  processBackgroundImage,
} from './background-image.js';
export { type CustomCssStore, createCustomCss } from './custom-css.js';
