import { z } from 'zod';
import {
  ACCENT_IDS,
  APPEARANCE_VERSION,
  BACKGROUND_IDS,
  IMAGE_POSITIONS,
  ONBOARDING_STEPS,
  type Appearance,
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

export const appearanceSchema = shaped<Appearance>()(
  z.object({
    version: z.literal(APPEARANCE_VERSION),
    accent: z.enum([...ACCENT_IDS, 'custom']),
    customAccent: z.string().nullable(),
    background: z.enum(BACKGROUND_IDS),
    cardOpacity: z.number(),
    blur: z.boolean(),
    image: z
      .object({
        name: z.string(),
        dim: z.number(),
        position: z.enum(IMAGE_POSITIONS),
        average: z.string(),
        width: z.number(),
        height: z.number(),
        bytes: z.number(),
        originalBytes: z.number(),
      })
      .nullable(),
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
