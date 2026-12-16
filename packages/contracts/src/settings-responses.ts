import { z } from 'zod';
import {
  ACCENT_IDS,
  APPEARANCE_VERSION,
  BACKGROUND_CHOICES,
  BLUR_STRENGTHS,
  BORDER_STRENGTHS,
  DAYLIGHT_PHASES,
  HEMISPHERES,
  SEASONS,
  WEATHER_GROUPS,
  CUSTOM_CSS_PROBLEMS,
  CORNER_RADII,
  IMAGE_POSITIONS,
  ONBOARDING_STEPS,
  SPACINGS,
  SURFACE_TONES,
  THEME_FILE_FORMAT,
  THEME_FILE_VERSION,
  type Appearance,
  type AppearanceStudio,
  type AssetFacts,
  type OnboardingState,
  type Personalization,
  type ThemeFile,
  type ThemeImport,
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

const wallpaperChoice = z.object({
  asset: z.string(),
  position: z.enum(IMAGE_POSITIONS),
  dim: z.number(),
});

const themeSettings = z.object({ ...visualShape, wallpaper: wallpaperChoice.nullable() });

const wallpaperCondition = z.union([
  z.object({ type: z.literal('always') }),
  z.object({
    type: z.literal('time'),
    from: z.string(),
    to: z.string(),
    days: z.array(z.number()).optional(),
  }),
  z.object({ type: z.literal('daylight'), phase: z.enum(DAYLIGHT_PHASES) }),
  z.object({ type: z.literal('season'), season: z.enum(SEASONS) }),
  z.object({ type: z.literal('sky'), sky: z.array(z.enum(WEATHER_GROUPS)) }),
]);

const wallpaperPlan = z.object({
  rules: z.array(
    z.object({
      when: wallpaperCondition,
      wallpapers: z.array(wallpaperChoice),
      everyMinutes: z.number().optional(),
    }),
  ),
  fallback: wallpaperChoice.nullable(),
  timeZone: z.string(),
  hemisphere: z.enum(HEMISPHERES),
  dayStart: z.string(),
  dayEnd: z.string(),
  weatherWidgetId: z.number().optional(),
});

/** A page's own values; 'default' is a value here, because it undoes what the base says. */
const pageOverrides = z.object({
  accent: z
    .object({ accent: visualShape.accent, customAccent: visualShape.customAccent })
    .optional(),
  background: z
    .object({
      background: visualShape.background,
      customBackground: visualShape.customBackground,
    })
    .optional(),
  cardOpacity: z.number().optional(),
  blur: z.boolean().optional(),
  blurStrength: z.enum(BLUR_STRENGTHS).optional(),
  surface: z.enum(SURFACE_TONES).optional(),
  border: z.enum(BORDER_STRENGTHS).optional(),
  radius: z.enum(CORNER_RADII).optional(),
  spacing: z.enum(SPACINGS).optional(),
  wallpaper: wallpaperChoice.nullable().optional(),
});

export const appearanceStudioSchema = shaped<AppearanceStudio>()(
  z.object({
    revision: z.number(),
    state: z.object({
      own: themeSettings,
      activeThemeId: z.string().nullable(),
      themes: z.array(z.object({ id: z.string(), name: z.string(), settings: themeSettings })),
      pages: z.array(
        z.object({
          pageId: z.number(),
          themeId: z.string().nullable(),
          overrides: pageOverrides,
          plan: wallpaperPlan.optional(),
        }),
      ),
      plan: wallpaperPlan.nullable(),
      library: z.array(z.object({ id: z.string(), label: z.string() })),
    }),
    assets: z.array(assetFactsSchema),
    themesWithCss: z.array(z.string()),
  }),
);

export const personalizationSchema = shaped<Personalization>()(
  z.object({
    activeTheme: z.object({ id: z.string(), name: z.string().optional() }).optional(),
    pages: z.record(z.string(), appearanceSchema).optional(),
    wallpapers: z
      .object({
        plan: wallpaperPlan.optional(),
        pages: z.record(z.string(), wallpaperPlan.nullable()).optional(),
        assets: z.array(assetFactsSchema),
        weather: z
          .record(
            z.string(),
            z.object({
              condition: z.string(),
              isDay: z.boolean().nullable(),
              fetchedAt: z.number(),
            }),
          )
          .optional(),
      })
      .optional(),
  }),
);

export const themeFileSchema = shaped<ThemeFile>()(
  z.object({
    format: z.literal(THEME_FILE_FORMAT),
    version: z.literal(THEME_FILE_VERSION),
    name: z.string(),
    settings: z.object({
      ...visualShape,
      wallpaper: z
        .object({ sha256: z.string(), position: z.enum(IMAGE_POSITIONS), dim: z.number() })
        .nullable(),
    }),
    wallpapers: z.array(z.object({ sha256: z.string(), data: z.string() })).optional(),
    css: z.string().optional(),
  }),
);

export const themeImportSchema = shaped<ThemeImport>()(
  z.object({
    name: z.string(),
    settings: themeSettings,
    assets: z.array(assetFactsSchema),
    css: z.string().nullable(),
    cssProblem: z.enum(CUSTOM_CSS_PROBLEMS).nullable(),
    missingWallpaper: z.boolean(),
    nameTaken: z.boolean(),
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
