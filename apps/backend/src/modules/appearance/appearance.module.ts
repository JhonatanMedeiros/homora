import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { defineTransferSection, type TransferSection } from '../../core/transfer-registry.js';
import type { ExportedSettings } from '../services/index.js';
import { registerAppearanceRoutes } from './appearance.routes.js';
import { createBackgroundStore } from './background-image.js';
import { registerCustomCssRoutes } from './custom-css.routes.js';

type AppearanceRoutes = Parameters<typeof registerAppearanceRoutes>;

export type AppearanceModuleDependencies = {
  auth: AppearanceRoutes[2];
  audit: AuditLog;
  appearance: AppearanceRoutes[1];
  customCss: Parameters<typeof registerCustomCssRoutes>[1];
  /** Where an uploaded background image is kept; without it uploads are refused. */
  backgroundPath?: string;
};

export function registerAppearanceModule(app: FastifyInstance, deps: AppearanceModuleDependencies) {
  registerCustomCssRoutes(app, deps.customCss, deps.auth, deps.audit);
  registerAppearanceRoutes(
    app,
    deps.appearance,
    deps.auth,
    deps.audit,
    deps.backgroundPath ? createBackgroundStore(deps.backgroundPath) : undefined,
  );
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
