export const PRESET_IDS = ['operations', 'ambient', 'overview', 'custom'] as const;
export type PresetId = (typeof PRESET_IDS)[number];
