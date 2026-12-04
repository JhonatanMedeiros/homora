import { z } from 'zod';
import { SKIPPABLE_STEPS, type Appearance, type OnboardingState } from '@homora/shared';
import type {
  WeatherGeocodeResponse,
  WeatherObservation,
  WeatherProviderSummary,
} from '@homora/widgets';
import { dto, listOf, okResponse } from './common.js';
import { defineRoute } from './route.js';

export type AppearanceView = { appearance: Appearance };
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

const appearanceView = dto<AppearanceView>();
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
    response: dto<CustomCss>(),
  }),
  setCustomCss: defineRoute({
    method: 'PUT',
    path: '/api/appearance/custom-css',
    access: 'session',
    body: z
      .object({ css: z.string().max(200_000).optional(), enabled: z.boolean().optional() })
      .strict()
      .refine((value) => value.css !== undefined || value.enabled !== undefined),
    response: dto<CustomCss>(),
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
    response: dto<OnboardingState>(),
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
    response: dto<OnboardingState>(),
  }),
};

export const releaseNotes = {
  read: defineRoute({
    method: 'GET',
    path: '/api/release-notes',
    access: 'session',
    response: dto<ReleaseNotes>(),
  }),
};

export const weather = {
  providers: defineRoute({
    method: 'GET',
    path: '/api/weather/providers',
    access: 'session',
    response: listOf<WeatherProviderSummary>(),
  }),
  /** Stores a provider's API key; it is never read back. */
  setKey: defineRoute({
    method: 'PUT',
    path: '/api/weather/providers/:provider',
    access: 'session',
    params: z.strictObject({ provider: z.string() }),
    body: z.object({ apiKey: z.string().trim().min(1).max(256) }).strict(),
    invalid: 'invalid-weather-api-key',
    response: dto<WeatherProviderSummary>(),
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
    response: dto<WeatherGeocodeResponse>(),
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
    response: dto<WeatherObservation>(),
  }),
};
