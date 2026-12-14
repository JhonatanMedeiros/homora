import { z } from 'zod';
import {
  ACCENT_IDS,
  APPEARANCE_VERSION,
  BACKGROUND_CHOICES,
  BLUR_STRENGTHS,
  BORDER_STRENGTHS,
  CORNER_RADII,
  IMAGE_POSITIONS,
  ONBOARDING_STEPS,
  SPACINGS,
  SURFACE_TONES,
  type Appearance,
  type AppearanceStudio,
  type AssetFacts,
  type OnboardingState,
} from '@homora/shared';
import {
  WEATHER_CONDITION_CODES,
  WEATHER_PROVIDER_IDS,
  WEATHER_UNITS,
  type WeatherGeocodeResponse,
  type WeatherObservation,
  type WeatherProviderSummary,
} from '@homora/widgets';
import { shaped } from './common.js';

const stops = z.tuple([z.string(), z.string()]);

/** The visual choices an appearance and a theme have in common. */
const visualShape = {
  accent: z.enum([...ACCENT_IDS, 'custom']),
  customAccent: z.string().nullable(),
  background: z.enum(BACKGROUND_CHOICES),
  cardOpacity: z.number(),
  blur: z.boolean(),
  customBackground: z.object({ light: stops, dark: stops }).optional(),
  surface: z.enum(SURFACE_TONES).exclude(['default']).optional(),
  border: z.enum(BORDER_STRENGTHS).exclude(['default']).optional(),
  radius: z.enum(CORNER_RADII).exclude(['default']).optional(),
  spacing: z.enum(SPACINGS).exclude(['default']).optional(),
  blurStrength: z.enum(BLUR_STRENGTHS).exclude(['default']).optional(),
};

const assetFactsShape = {
  average: z.string(),
  width: z.number(),
  height: z.number(),
  bytes: z.number(),
  originalBytes: z.number(),
};

export const appearanceSchema = shaped<Appearance>()(
  z.object({
    version: z.literal(APPEARANCE_VERSION),
    ...visualShape,
    image: z
      .object({
        name: z.string(),
        dim: z.number(),
        position: z.enum(IMAGE_POSITIONS),
        ...assetFactsShape,
      })
      .nullable(),
  }),
);

export const assetFactsSchema = shaped<AssetFacts>()(
  z.object({ id: z.string(), ...assetFactsShape }),
);

const themeSettings = z.object({
  ...visualShape,
  wallpaper: z
    .object({ asset: z.string(), position: z.enum(IMAGE_POSITIONS), dim: z.number() })
    .nullable(),
});

export const appearanceStudioSchema = shaped<AppearanceStudio>()(
  z.object({
    revision: z.number(),
    state: z.object({ own: themeSettings }),
    assets: z.array(assetFactsSchema),
  }),
);

export const onboardingStateSchema = shaped<OnboardingState>()(
  z.object({
    dismissed: z.boolean(),
    steps: z.array(
      z.object({
        id: z.literal(ONBOARDING_STEPS.map((step) => step.id)),
        level: z.literal(ONBOARDING_STEPS.map((step) => step.level)),
        done: z.boolean(),
        skipped: z.boolean(),
      }),
    ),
  }),
);

const providerId = z.enum(WEATHER_PROVIDER_IDS);
const condition = z.enum(WEATHER_CONDITION_CODES);
export const weatherProviderSchema = shaped<WeatherProviderSummary>()(
  z.object({
    id: providerId,
    label: z.string(),
    requiresApiKey: z.boolean(),
    configured: z.boolean(),
    attribution: z.string(),
  }),
);
export const weatherGeocodeSchema = shaped<WeatherGeocodeResponse>()(
  z.object({
    provider: providerId,
    results: z.array(
      z.object({
        name: z.string(),
        region: z.string().nullable(),
        country: z.string().nullable(),
        latitude: z.number(),
        longitude: z.number(),
        timezone: z.string().nullable(),
      }),
    ),
  }),
);
export const weatherObservationSchema = shaped<WeatherObservation>()(
  z.object({
    current: z.object({
      temperature: z.number(),
      feelsLike: z.number().nullable(),
      humidity: z.number().nullable(),
      windSpeed: z.number().nullable(),
      condition,
      isDay: z.boolean().nullable(),
    }),
    daily: z.array(
      z.object({
        date: z.string(),
        tempMin: z.number(),
        tempMax: z.number(),
        condition,
        precipitationProbability: z.number().nullable(),
      }),
    ),
    location: z.object({
      latitude: z.number(),
      longitude: z.number(),
      name: z.string().nullable(),
    }),
    unit: z.enum(WEATHER_UNITS),
    provider: z.object({ id: providerId, attribution: z.string() }),
    cache: z.object({ fetchedAt: z.number(), expiresAt: z.number(), hit: z.boolean() }),
  }),
);
