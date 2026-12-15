export const FILTERS = [
  'q',
  'kind',
  'category',
  'location',
  'lifecycle',
  'installation',
  'warranty',
  'maintenance',
  'link',
  'archived',
] as const;
export type FilterName = (typeof FILTERS)[number];
export type Filters = Partial<Record<FilterName, string>>;
