import { isAlias, isMap, isSeq, parseAllDocuments, visit, type Document } from 'yaml';

/** Character cap shared with the file reader. Checked before the parser runs. */
export const YAML_MAX_CHARS = 1_000_000;
/** Nested maps and sequences. A deeper document is refused before it is printed. */
export const YAML_MAX_DEPTH = 64;
export const YAML_MAX_NODES = 100_000;
export const YAML_MAX_DOCUMENTS = 100;
/**
 * Alias nodes, not expanded values. `maxAliasCount` only applies to `toJS`, which this parser
 * never calls, so aliases stay as references and a document with more than this many is refused.
 */
export const YAML_MAX_ALIASES = 10;
export const YAML_MAX_WARNINGS = 20;

/**
 * YAML 1.2 core, with no custom tags and no merge-key expansion. Unknown tags stay text.
 * `logLevel: 'silent'` keeps the source out of console warnings. Integers stay exact.
 */
const YAML_PARSE_OPTIONS = {
  customTags: null,
  intAsBigInt: true,
  logLevel: 'silent',
  merge: false,
  prettyErrors: true,
  resolveKnownTags: false,
  schema: 'core',
  strict: true,
  uniqueKeys: true,
  version: '1.2',
} as const;

export type YamlFailureCode =
  | 'empty'
  | 'size'
  | 'syntax'
  | 'depth'
  | 'nodes'
  | 'documents'
  | 'aliases';

export type YamlFailure = {
  ok: false;
  error: YamlFailureCode;
  line?: number;
  column?: number;
};

export type YamlSpot = { id: number; line: number; column: number };

export type YamlLoaded = {
  ok: true;
  documents: readonly Document[];
  warnings: readonly YamlSpot[];
  warningsOmitted: boolean;
};

type YamlLimits = {
  chars: number;
  depth: number;
  nodes: number;
  documents: number;
  aliases: number;
};

/** Tests may tighten a limit. They cannot raise the caps used by the tools. */
function limitsOf(override?: Partial<YamlLimits>): YamlLimits {
  return {
    chars: Math.min(override?.chars ?? YAML_MAX_CHARS, YAML_MAX_CHARS),
    depth: Math.min(override?.depth ?? YAML_MAX_DEPTH, YAML_MAX_DEPTH),
    nodes: Math.min(override?.nodes ?? YAML_MAX_NODES, YAML_MAX_NODES),
    documents: Math.min(override?.documents ?? YAML_MAX_DOCUMENTS, YAML_MAX_DOCUMENTS),
    aliases: Math.min(override?.aliases ?? YAML_MAX_ALIASES, YAML_MAX_ALIASES),
  };
}

type Spotted = { linePos?: ReadonlyArray<{ line: number; col: number }> };

function spot(error: Spotted): { line: number; column: number } {
  const pos = error.linePos?.[0];
  return { line: pos?.line ?? 1, column: pos?.col ?? 1 };
}

function collectionDepth(path: readonly unknown[], node: unknown): number {
  let depth = 0;
  for (const item of path) {
    if (isMap(item) || isSeq(item)) depth += 1;
  }
  if (isMap(node) || isSeq(node)) depth += 1;
  return depth;
}

function measure(doc: Document): { nodes: number; aliases: number; depth: number } {
  let nodes = 0;
  let aliases = 0;
  let depth = 0;
  visit(doc, {
    Node(_key, node, path) {
      nodes += 1;
      if (isAlias(node)) aliases += 1;
      const level = collectionDepth(path, node);
      if (level > depth) depth = level;
    },
  });
  return { nodes, aliases, depth };
}

/** Parse YAML without resolving tags, merges or aliases into JavaScript values. */
export function readYamlDocuments(
  input: string,
  override?: Partial<YamlLimits>,
): YamlLoaded | YamlFailure {
  const limits = limitsOf(override);
  const source = input.replace(/^\uFEFF/u, '');
  if (source.length > limits.chars) return { ok: false, error: 'size' };
  if (source.trim().length === 0) return { ok: false, error: 'empty' };
  let parsed: readonly Document[];
  try {
    parsed = parseAllDocuments(source, YAML_PARSE_OPTIONS);
  } catch {
    return { ok: false, error: 'syntax', line: 1, column: 1 };
  }
  if (parsed.length === 0) return { ok: false, error: 'empty' };
  if (parsed.length > limits.documents) return { ok: false, error: 'documents' };
  for (const doc of parsed) {
    const error = doc.errors[0];
    if (error) return { ok: false, error: 'syntax', ...spot(error) };
  }
  let nodes = 0;
  let aliases = 0;
  let depth = 0;
  for (const doc of parsed) {
    const measured = measure(doc);
    nodes += measured.nodes;
    aliases += measured.aliases;
    if (measured.depth > depth) depth = measured.depth;
  }
  if (aliases > limits.aliases) return { ok: false, error: 'aliases' };
  if (depth > limits.depth) return { ok: false, error: 'depth' };
  if (nodes > limits.nodes) return { ok: false, error: 'nodes' };
  const warnings: YamlSpot[] = [];
  let warningsOmitted = false;
  for (const doc of parsed) {
    for (const warning of doc.warnings) {
      if (warnings.length >= YAML_MAX_WARNINGS) {
        warningsOmitted = true;
        break;
      }
      warnings.push({ id: warnings.length, ...spot(warning) });
    }
  }
  return { ok: true, documents: parsed, warnings, warningsOmitted };
}

export type YamlSuccess = {
  ok: true;
  text: string;
  warnings: readonly YamlSpot[];
  warningsOmitted: boolean;
};

export type YamlResult = YamlSuccess | YamlFailure;

/** Re-indent documents. The caller keeps the original text for comparison. */
export function formatYaml(input: string): YamlResult {
  const loaded = readYamlDocuments(input);
  if (!loaded.ok) return loaded;
  try {
    const text = loaded.documents.map((doc) => doc.toString({ indent: 2, lineWidth: 0 })).join('');
    return {
      ok: true,
      text,
      warnings: loaded.warnings,
      warningsOmitted: loaded.warningsOmitted,
    };
  } catch {
    return { ok: false, error: 'syntax', line: 1, column: 1 };
  }
}
