import { z } from 'zod';
import {
  SKIPPABLE_STEPS,
  type Appearance,
  type AssetFacts,
  type Personalization,
} from '@homora/shared';
import { okResponse, shaped } from './common.js';
import {
  appearanceSchema,
  appearanceStudioSchema,
  assetFactsSchema,
  onboardingStateSchema,
  personalizationSchema,
  themeFileSchema,
  themeImportSchema,
  weatherGeocodeSchema,
  weatherObservationSchema,
  weatherProviderSchema,
} from './settings-responses.js';
import { defineRoute } from './route.js';

export type AppearanceView = { appearance: Appearance; personalization?: Personalization };
export type CustomCss = {
  css: string;
  /** Only a non-empty stylesheet can be on. */
  enabled: boolean;
  bytes: number;
  /** Changes whenever the text does, so the browser fetches the new file. */
  version: string;
};
/** The release feed as the project publishes it (Atom XML); `demo` in development. */
export type ReleaseNotes = { feed: string; demo: boolean };

const appearanceView = shaped<AppearanceView>()(
  z.object({ appearance: appearanceSchema, personalization: personalizationSchema.optional() }),
);
/** `on` includes the part in an export. */
const included = z.enum(['on']).optional();
const stagedAsset = shaped<{ asset: AssetFacts }>()(z.object({ asset: assetFactsSchema }));
const customCss = shaped<CustomCss>()(
  z.object({ css: z.string(), enabled: z.boolean(), bytes: z.number(), version: z.string() }),
);
const skippable: readonly string[] = SKIPPABLE_STEPS;

/** How Homora looks. Agents never change it: there is no MCP tool or agent scope for it. */
export const appearance = {
  read: defineRoute({
    method: 'GET',
    path: '/api/appearance',
    access: 'session',
    response: appearanceView,
  }),
  /** Checked by the shared appearance rules; a change that leaves text unreadable answers 422. */
  save: defineRoute({
    method: 'PUT',
    path: '/api/appearance',
    access: 'session',
    body: z.unknown(),
    response: appearanceView,
    errors: ['appearance-contrast'],
  }),
  reset: defineRoute({
    method: 'DELETE',
    path: '/api/appearance',
    access: 'session',
    response: appearanceView,
  }),
  /** The raw bytes of a JPEG, PNG or WebP picture; the server re-encodes it. */
  setBackground: defineRoute({
    method: 'PUT',
    path: '/api/appearance/background',
    access: 'session',
    response: appearanceView,
    errors: [
      'image-too-large',
      'image-unsupported',
      'image-storage-unavailable',
      'appearance-contrast',
    ],
  }),
  removeBackground: defineRoute({
    method: 'DELETE',
    path: '/api/appearance/background',
    access: 'session',
    response: appearanceView,
  }),
  /** Everything the Theme Studio edits, with the revision a save has to name. */
  studio: defineRoute({
    method: 'GET',
    path: '/api/appearance/studio',
    access: 'session',
    response: appearanceStudioSchema,
  }),
  /** All the changes of one save, applied together or not at all. */
  changes: defineRoute({
    method: 'POST',
    path: '/api/appearance/changes',
    access: 'session',
    body: z.unknown(),
    response: appearanceStudioSchema,
    errors: [
      'appearance-contrast',
      'appearance-stale',
      'appearance-asset-missing',
      'wallpaper-in-use',
      'theme-missing',
      'theme-name',
      'theme-limit',
      'page-missing',
    ],
  }),
  /** One look as a portable file: appearance only, with its picture and CSS when asked for. */
  themeFile: defineRoute({
    method: 'GET',
    path: '/api/appearance/theme-file',
    access: 'session',
    query: z.strictObject({
      theme: z.string().max(80),
      /** Used when the look has no name of its own. */
      name: z.string().max(80),
      wallpaper: included,
      css: included,
    }),
    response: themeFileSchema,
    errors: ['theme-missing'],
  }),
  /** Validates a theme file for a preview; nothing is saved or applied. */
  inspectTheme: defineRoute({
    method: 'POST',
    path: '/api/appearance/themes/inspect',
    access: 'session',
    body: z.unknown(),
    response: themeImportSchema,
    errors: [
      'theme-file-invalid',
      'theme-file-version',
      'theme-file-too-large',
      'image-too-large',
      'image-unsupported',
      'image-animated',
      'image-invalid',
      'image-storage-unavailable',
    ],
  }),
  /** The stylesheet a theme brought, shown as text for review. It is never applied from here. */
  themeCss: defineRoute({
    method: 'GET',
    path: '/api/appearance/themes/:id/css',
    access: 'session',
    params: z.strictObject({ id: z.string().regex(/^[0-9a-f]{32}$/) }),
    invalidParams: { status: 404, code: 'theme-missing' },
    response: z.object({ css: z.string() }),
    errors: ['theme-missing'],
  }),
  /** The raw bytes of a picture, kept aside until a save refers to it. */
  stageWallpaper: defineRoute({
    method: 'POST',
    path: '/api/appearance/assets/wallpapers',
    access: 'session',
    response: stagedAsset,
    errors: [
      'image-too-large',
      'image-unsupported',
      'image-animated',
      'image-invalid',
      'image-storage-unavailable',
    ],
  }),
  /** The picture itself (image/webp); its name changes with every upload. */
  background: defineRoute({
    method: 'GET',
    path: '/api/appearance/background/:name',
    access: 'session',
    params: z.strictObject({ name: z.string() }),
    response: null,
  }),
  customCss: defineRoute({
    method: 'GET',
    path: '/api/appearance/custom-css',
    access: 'session',
    response: customCss,
  }),
  setCustomCss: defineRoute({
    method: 'PUT',
    path: '/api/appearance/custom-css',
    access: 'session',
    body: z
      .object({ css: z.string().max(200_000).optional(), enabled: z.boolean().optional() })
      .strict()
      .refine((value) => value.css !== undefined || value.enabled !== undefined),
    response: customCss,
    errors: ['custom-css-invalid'],
  }),
  /** The stylesheet (text/css), empty while it is off. */
  customStylesheet: defineRoute({
    method: 'GET',
    path: '/api/appearance/custom.css',
    access: 'session',
    response: null,
  }),
};

export const onboarding = {
  read: defineRoute({
    method: 'GET',
    path: '/api/onboarding',
    access: 'session',
    response: onboardingStateSchema,
  }),
  save: defineRoute({
    method: 'PUT',
    path: '/api/onboarding',
    access: 'session',
    body: z
      .object({
        dismissed: z.boolean().optional(),
        skipped: z
          .array(z.string().refine((id) => skippable.includes(id)))
          .max(SKIPPABLE_STEPS.length)
          .optional(),
      })
      .strict(),
    response: onboardingStateSchema,
  }),
};

export const releaseNotes = {
  read: defineRoute({
    method: 'GET',
    path: '/api/release-notes',
    access: 'session',
    response: shaped<ReleaseNotes>()(z.object({ feed: z.string(), demo: z.boolean() })),
  }),
};

export const weather = {
  providers: defineRoute({
    method: 'GET',
    path: '/api/weather/providers',
    access: 'session',
    response: z.array(weatherProviderSchema),
  }),
  /** Stores a provider's API key; it is never read back. */
  setKey: defineRoute({
    method: 'PUT',
    path: '/api/weather/providers/:provider',
    access: 'session',
    params: z.strictObject({ provider: z.string() }),
    body: z.object({ apiKey: z.string().trim().min(1).max(256) }).strict(),
    invalid: 'invalid-weather-api-key',
    response: weatherProviderSchema,
    errors: ['invalid-weather-provider'],
  }),
  clearKey: defineRoute({
    method: 'DELETE',
    path: '/api/weather/providers/:provider',
    access: 'session',
    params: z.strictObject({ provider: z.string() }),
    response: okResponse,
    errors: ['invalid-weather-provider'],
  }),
  geocode: defineRoute({
    method: 'GET',
    path: '/api/weather/geocode',
    access: 'session',
    query: z
      .object({
        provider: z.string().optional(),
        q: z.string().trim().min(2).max(100),
        limit: z.coerce.number().int().min(1).max(5).default(5),
      })
      .strict(),
    invalid: 'invalid-query',
    response: weatherGeocodeSchema,
  }),
  forecast: defineRoute({
    method: 'GET',
    path: '/api/weather',
    access: 'session',
    query: z
      .object({
        provider: z.string().optional(),
        lat: z.coerce.number().finite().min(-90).max(90),
        lon: z.coerce.number().finite().min(-180).max(180),
        unit: z.string().optional(),
        name: z.string().trim().min(1).max(120).optional(),
      })
      .strict(),
    invalid: 'invalid-query',
    response: weatherObservationSchema,
  }),
};
