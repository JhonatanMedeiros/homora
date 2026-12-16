import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { defineTransferSection, type TransferSection } from '../../core/transfer-registry.js';
import type { ExportedSettings } from '../services/index.js';
import { registerAppearanceRoutes, type WeatherReading } from './appearance.routes.js';
import { createAssetStore } from './asset-store.js';
import { createBackgroundStore } from './background-image.js';
import { registerCustomCssRoutes } from './custom-css.routes.js';
import { createStudio } from './studio.js';
import { registerStudioRoutes } from './studio.routes.js';
import { createThemeFiles } from './theme-files.js';
import { registerThemeRoutes } from './theme.routes.js';

type AppearanceRoutes = Parameters<typeof registerAppearanceRoutes>;

export type AppearanceModuleDependencies = {
  auth: AppearanceRoutes[2];
  audit: AuditLog;
  sqlite: DatabaseSync;
  appearance: AppearanceRoutes[1];
  customCss: Parameters<typeof registerCustomCssRoutes>[1];
  /** Where an uploaded background image is kept; without it uploads are refused. */
  backgroundPath?: string;
  /** The directory of library pictures; defaults to one beside the background file. */
  assetsPath?: string;
  /** What weather widgets already fetched, for schedules that follow the weather. */
  weather?: WeatherReading;
};

export function registerAppearanceModule(app: FastifyInstance, deps: AppearanceModuleDependencies) {
  const { sqlite, appearance, auth, audit, backgroundPath } = deps;
  const background = backgroundPath ? createBackgroundStore(backgroundPath) : undefined;
  const directory = deps.assetsPath ?? (backgroundPath && `${backgroundPath}.assets`);
  const assets = directory ? createAssetStore(sqlite, directory) : undefined;
  registerCustomCssRoutes(app, deps.customCss, auth, audit);
  const { weather } = deps;
  registerAppearanceRoutes(app, appearance, auth, audit, background, assets, weather);
  const studio = createStudio({ sqlite, appearance, assets, background });
  registerStudioRoutes(app, studio, auth, audit, assets);
  const files = createThemeFiles({ appearance, customCss: deps.customCss, assets, background });
  registerThemeRoutes(app, files, appearance);
}

/** The appearance and custom CSS sections of a configuration export. */
export function appearanceTransferSections(
  appearance: Pick<AppearanceModuleDependencies['appearance'], 'effective'>,
  customCss: Pick<AppearanceModuleDependencies['customCss'], 'get'>,
): TransferSection<ExportedSettings>[] {
  return [
    defineTransferSection('appearance', () => appearance.effective()),
    defineTransferSection('customCss', () => {
      const { enabled, css } = customCss.get();
      return { enabled, css };
    }),
  ];
}
