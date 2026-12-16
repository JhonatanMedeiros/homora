import { z } from 'zod';
import { profileSchema, type Ref, type TvProfile } from './profiles/index';
import { PROFILES_MAX, STORE_VERSION } from './store';

/** Profiles as a file: preferences and references, to carry to another browser. */
export const FILE_KIND = 'homora-tv-profiles';
export const FILE_MAX = 256 * 1024;

const fileSchema = z.object({
  kind: z.literal(FILE_KIND),
  version: z.literal(STORE_VERSION),
  installationId: z.string().min(1).max(64),
  profiles: z.array(profileSchema).min(1).max(PROFILES_MAX),
});
export type TvFile = z.infer<typeof fileSchema>;

export const exportProfiles = (profiles: TvProfile[], installationId: string): string =>
  JSON.stringify(
    fileSchema.parse({
      kind: FILE_KIND,
      version: STORE_VERSION,
      installationId,
      profiles,
    }),
    null,
    2,
  );

export type FileError = 'too-large' | 'not-json' | 'other-file' | 'newer' | 'invalid';

export function parseFile(text: string): { file: TvFile } | { error: FileError } {
  if (text.length > FILE_MAX) return { error: 'too-large' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { error: 'not-json' };
  }
  const head = json as { kind?: unknown; version?: unknown } | null;
  if (head?.kind !== FILE_KIND) return { error: 'other-file' };
  if (typeof head.version === 'number' && head.version > STORE_VERSION) return { error: 'newer' };
  const parsed = fileSchema.safeParse(json);
  return parsed.success ? { file: parsed.data } : { error: 'invalid' };
}

export type RefKind = 'page' | 'group' | 'monitor';
/** What exists here, to bind references to. */
export type Catalog = Record<RefKind, Ref[]> & { widget: Ref[] };

export type Unbound = {
  /** The same for every use of one reference, so one choice settles all of them. */
  key: string;
  kind: RefKind;
  name: string;
  /** Exactly one thing here has this name. */
  suggestion: number | null;
};

export const refKey = (kind: RefKind, ref: Ref) => `${kind}:${ref.id}:${ref.name}`;

function refsOf(profile: TvProfile): [RefKind, Ref][] {
  const { privacy } = profile;
  return [
    ...profile.playlist.flatMap((entry): [RefKind, Ref][] =>
      entry.kind === 'page' ? [['page', entry.page]] : [],
    ),
    ...(privacy.pages ?? []).map((ref): [RefKind, Ref] => ['page', ref]),
    ...privacy.excludedGroups.map((ref): [RefKind, Ref] => ['group', ref]),
    ...privacy.excludedMonitors.map((ref): [RefKind, Ref] => ['monitor', ref]),
    ...privacy.aliases.map((ref): [RefKind, Ref] => ['monitor', { id: ref.id, name: ref.name }]),
  ];
}

/** An id is trusted only from the installation that wrote it. */
const boundById = (ref: Ref, kind: RefKind, catalog: Catalog, same: boolean) =>
  same && catalog[kind].some((item) => item.id === ref.id);

/** The references that need a person to say what they stand for here. */
export function unbound(file: TvFile, installationId: string, catalog: Catalog): Unbound[] {
  const same = file.installationId === installationId;
  const found = new Map<string, Unbound>();
  for (const profile of file.profiles)
    for (const [kind, ref] of refsOf(profile)) {
      if (boundById(ref, kind, catalog, same)) continue;
      const named = catalog[kind].filter((item) => item.name === ref.name);
      found.set(refKey(kind, ref), {
        key: refKey(kind, ref),
        kind,
        name: ref.name,
        suggestion: named.length === 1 ? named[0]!.id : null,
      });
    }
  return [...found.values()];
}

type Binding = {
  installationId: string;
  catalog: Catalog;
  /** By reference key, the id chosen here; absent or null leaves it unmatched. */
  choices: Record<string, number | null>;
  /** Whether a Technical profile keeps what it shows. Off, it arrives as Shared. */
  keepDetails: boolean;
};

/**
 * A profile of the file as it can be used here. Unmatched references keep only their name (id 0):
 * a page entry shows as missing, and an exclusion or alias still applies to that name. What would
 * open something up, an allowed page or a selected widget, is dropped instead.
 */
export function bindProfile(file: TvFile, profile: TvProfile, binding: Binding): TvProfile {
  const { catalog, choices } = binding;
  const same = file.installationId === binding.installationId;
  const bind = (kind: RefKind, ref: Ref): Ref => {
    if (boundById(ref, kind, catalog, same)) return { id: ref.id, name: ref.name };
    const chosen = catalog[kind].find((item) => item.id === choices[refKey(kind, ref)]);
    return chosen ?? { id: 0, name: ref.name };
  };
  const { privacy } = profile;
  const technical = privacy.mode === 'technical';
  return {
    ...profile,
    playlist: profile.playlist.map((entry) =>
      entry.kind === 'page' ? { ...entry, page: bind('page', entry.page) } : entry,
    ),
    privacy: {
      ...privacy,
      mode: technical && !binding.keepDetails ? 'shared' : privacy.mode,
      details: binding.keepDetails ? privacy.details : [],
      pages: privacy.pages?.map((ref) => bind('page', ref)).filter((ref) => ref.id > 0) ?? null,
      excludedGroups: privacy.excludedGroups.map((ref) => bind('group', ref)),
      excludedMonitors: privacy.excludedMonitors.map((ref) => bind('monitor', ref)),
      aliases: privacy.aliases.map((item) => ({
        ...bind('monitor', { id: item.id, name: item.name }),
        alias: item.alias,
      })),
      widgets:
        same && binding.keepDetails
          ? privacy.widgets.filter((ref) => catalog.widget.some((item) => item.id === ref.id))
          : [],
    },
  };
}
