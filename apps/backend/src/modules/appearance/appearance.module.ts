import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { defineTransferSection, type TransferSection } from '../../core/transfer-registry.js';
import type { ExportedSettings } from '../services/index.js';
import { registerAppearanceRoutes } from './appearance.routes.js';
import { createAssetStore } from './asset-store.js';
import { createBackgroundStore } from './background-image.js';
import { registerCustomCssRoutes } from './custom-css.routes.js';
import { createStudio } from './studio.js';
import { registerStudioRoutes } from './studio.routes.js';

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
};

export function registerAppearanceModule(app: FastifyInstance, deps: AppearanceModuleDependencies) {
  const { sqlite, appearance, auth, audit, backgroundPath } = deps;
  const background = backgroundPath ? createBackgroundStore(backgroundPath) : undefined;
  const directory = deps.assetsPath ?? (backgroundPath && `${backgroundPath}.assets`);
  const assets = directory ? createAssetStore(sqlite, directory) : undefined;
  registerCustomCssRoutes(app, deps.customCss, auth, audit);
  registerAppearanceRoutes(app, appearance, auth, audit, background, assets);
  const studio = createStudio({ sqlite, appearance, assets, background });
  registerStudioRoutes(app, studio, auth, audit, assets);
}

/** The appearance and custom CSS sections of a configuration export. */
export function appearanceTransferSections(
  appearance: Pick<AppearanceModuleDependencies['appearance'], 'get'>,
  customCss: Pick<AppearanceModuleDependencies['customCss'], 'get'>,
): TransferSection<ExportedSettings>[] {
  return [
    defineTransferSection('appearance', () => appearance.get()),
    defineTransferSection('customCss', () => {
      const { enabled, css } = customCss.get();
      return { enabled, css };
    }),
  ];
}
