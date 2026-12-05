// Public interface of the appearance module; other modules import only from here.
export { type AppearanceStore, createAppearance } from './appearance.js';
export {
  type BackgroundStore,
  ImageRejected,
  createBackgroundStore,
  processBackgroundImage,
} from './background-image.js';
export { type CustomCssStore, createCustomCss } from './custom-css.js';
export { registerCustomCssRoutes } from './custom-css.routes.js';
export { registerAppearanceRoutes } from './appearance.routes.js';
export { appearanceTransferSections, registerAppearanceModule } from './appearance.module.js';
