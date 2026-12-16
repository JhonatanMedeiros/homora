import { z } from 'zod';

/** Everything a TV profile can hold: preferences and references, never data read from the server. */
export const DURATION_MIN = 5;
export const DURATION_MAX = 30 * 60;
export const PLAYLIST_MAX = 40;
export const NAME_MAX = 60;
export const REFS_MAX = 200;

export const PRESET_IDS = ['operations', 'ambient', 'overview', 'custom'] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export const SCREEN_IDS = [
  'overview',
  'services',
  'monitoring',
  'incidents',
  'infrastructure',
  'map',
  'maintenance',
  'ambient',
] as const;
export type ScreenId = (typeof SCREEN_IDS)[number];

export const TRANSITIONS = ['fade', 'instant', 'slide'] as const;
export const OVERFLOWS = ['paginate', 'scroll', 'fit'] as const;
export const PRIVACY_MODES = ['shared', 'technical', 'discreet'] as const;
export type PrivacyMode = (typeof PRIVACY_MODES)[number];
/** What Technical may show, each one asked for by name. */
export const DETAIL_IDS = [
  'addresses',
  'descriptions',
  'errors',
  'infrastructure',
  'location',
  'publicIp',
  'notes',
  'integrations',
] as const;
export type DetailId = (typeof DETAIL_IDS)[number];

const key = z.string().min(1).max(64);
const label = z.string().max(200);
/** A page, group or monitor, with the name it had, so a missing or foreign one can be told apart. */
export const refSchema = z.object({ id: z.number().int().min(0), name: label });
export type Ref = z.infer<typeof refSchema>;

const seconds = z.number().int().min(DURATION_MIN).max(DURATION_MAX);
const entryBase = { id: key, enabled: z.boolean(), seconds: seconds.nullable() };
export const entrySchema = z.discriminatedUnion('kind', [
  z.object({ ...entryBase, kind: z.literal('screen'), screen: z.enum(SCREEN_IDS) }),
  z.object({ ...entryBase, kind: z.literal('page'), page: refSchema }),
]);
export type TvEntry = z.infer<typeof entrySchema>;

export const privacySchema = z.object({
  mode: z.enum(PRIVACY_MODES).default('shared'),
  /** Discreet only: names are shown because someone asked. */
  showNames: z.boolean().default(false),
  details: z.array(z.enum(DETAIL_IDS)).max(DETAIL_IDS.length).default([]),
  /** Null allows every page. */
  pages: z.array(refSchema).max(REFS_MAX).nullable().default(null),
  excludedGroups: z.array(refSchema).max(REFS_MAX).default([]),
  excludedMonitors: z.array(refSchema).max(REFS_MAX).default([]),
  aliases: z
    .array(refSchema.extend({ alias: z.string().min(1).max(NAME_MAX) }))
    .max(REFS_MAX)
    .default([]),
  /** Widgets chosen one by one, for the kinds Homora does not classify as safe. */
  widgets: z.array(refSchema).max(REFS_MAX).default([]),
});
export type TvPrivacy = z.infer<typeof privacySchema>;
export const defaultPrivacy = (): TvPrivacy => privacySchema.parse({});

export const INCIDENT_MODES = ['banner', 'off', 'timed', 'persistent', 'adaptive'] as const;
export type IncidentMode = (typeof INCIDENT_MODES)[number];
export const INCIDENT_SCOPES = ['all', 'favorites', 'selected'] as const;

/** A time of day as "HH:MM", on the wall clock of the display. */
export const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export const incidentSchema = z.object({
  mode: z.enum(INCIDENT_MODES).default('banner'),
  scope: z.enum(INCIDENT_SCOPES).default('all'),
  /** The services of the "selected" scope; they also come first among several. */
  selected: z.array(refSchema).max(REFS_MAX).default([]),
  /** Empty means every group. */
  groups: z.array(refSchema).max(REFS_MAX).default([]),
  offline: z.boolean().default(true),
  degraded: z.boolean().default(false),
  automatic: z.boolean().default(true),
  manual: z.boolean().default(true),
  /** How long something has to be wrong before it is announced. */
  minMinutes: z.number().int().min(0).max(1440).default(0),
  /** Only announce between these times of day; null is always. */
  hours: z.object({ from: clockTime, to: clockTime }).nullable().default(null),
  duringMaintenance: z.boolean().default(false),
  qr: z.boolean().default(false),
  sound: z
    .object({
      enabled: z.boolean().default(false),
      volume: z.number().min(0).max(1).default(0.5),
      recovery: z.boolean().default(true),
      cooldownSeconds: z.number().int().min(0).max(3600).default(60),
    })
    .prefault({}),
});
export type TvIncidentSettings = z.infer<typeof incidentSchema>;
export const defaultIncidents = (): TvIncidentSettings => incidentSchema.parse({});

export const profileSchema = z.object({
  id: key,
  name: z.string().trim().min(1).max(NAME_MAX),
  preset: z.enum(PRESET_IDS),
  /** Off presents one screen only: the chosen one, or the first that can be shown. */
  rotate: z.boolean().default(true),
  fixed: key.nullable().default(null),
  playlist: z.array(entrySchema).max(PLAYLIST_MAX),
  seconds: seconds.default(30),
  transition: z.enum(TRANSITIONS).default('fade'),
  overflow: z.enum(OVERFLOWS).default('paginate'),
  /** Ask the browser to keep the screen on, where it can. */
  keepAwake: z.boolean().default(false),
  /** Move the picture a few pixels from time to time. */
  pixelShift: z.boolean().default(false),
  privacy: privacySchema.default(defaultPrivacy),
  incidents: incidentSchema.default(defaultIncidents),
});
export type TvProfile = z.infer<typeof profileSchema>;
export type ProfileChange = (change: (profile: TvProfile) => TvProfile) => void;
