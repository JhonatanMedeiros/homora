import { isAlias, isMap, isScalar, isSeq } from 'yaml';
import { readYamlDocuments, YAML_MAX_CHARS, type YamlFailure } from '../yaml/bounded-yaml';

export { YAML_MAX_CHARS };

/** Declared names only. Enough for a diagram, small enough to stay readable. */
export const COMPOSE_MAX_EACH = 80;

export type ComposeService = {
  name: string;
  dependsOn: readonly string[];
  networks: readonly string[];
  volumes: readonly string[];
};

export type ComposeLink = {
  from: string;
  kind: 'service' | 'network' | 'volume';
  name: string;
};

export type ComposeNote = 'alias' | 'include' | 'secrets' | 'bind' | 'extra-documents';

export type ComposeModel = {
  services: readonly ComposeService[];
  networks: readonly string[];
  volumes: readonly string[];
  unresolved: readonly ComposeLink[];
  cycles: readonly (readonly string[])[];
  notes: readonly ComposeNote[];
};

export type ComposeReady = { ok: true; model: ComposeModel };
export type ComposeFailure = YamlFailure | { ok: false; error: 'shape' | 'graph' };
export type ComposeResult = ComposeReady | ComposeFailure;

function cleanName(value: unknown): string | null {
  if (!isScalar(value)) return null;
  const raw = value.value;
  if (
    typeof raw !== 'string' &&
    typeof raw !== 'number' &&
    typeof raw !== 'bigint' &&
    typeof raw !== 'boolean'
  ) {
    return null;
  }
  const name = String(raw)
    .replace(/[\r\n\t]/gu, '')
    .trim();
  if (name.length === 0 || name.length > 80) return null;
  return name;
}

function pairs(node: unknown): { key: string; value: unknown }[] {
  if (!isMap(node)) return [];
  const found: { key: string; value: unknown }[] = [];
  for (const pair of node.items) {
    const key = cleanName(pair.key);
    if (key) found.push({ key, value: pair.value });
  }
  return found;
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function isHostPath(source: string): boolean {
  return (
    source.startsWith('.') ||
    source.startsWith('/') ||
    source.startsWith('~') ||
    source.startsWith('\\') ||
    /^[A-Za-z]:[\\/]/u.test(source)
  );
}

function namedVolume(spec: string, notes: Set<ComposeNote>): string | null {
  const source = spec.split(':')[0] ?? '';
  if (source.length === 0 || isHostPath(source)) {
    notes.add('bind');
    return null;
  }
  if (source.length > 80) return null;
  return source;
}

function volumeNames(node: unknown, notes: Set<ComposeNote>): string[] {
  if (isAlias(node)) {
    notes.add('alias');
    return [];
  }
  if (isSeq(node)) {
    const names: string[] = [];
    for (const item of node.items) {
      if (isAlias(item)) {
        notes.add('alias');
        continue;
      }
      if (isScalar(item) && typeof item.value === 'string') {
        const name = namedVolume(item.value, notes);
        if (name) names.push(name);
        continue;
      }
      if (!isMap(item)) continue;
      const fields = new Map(pairs(item).map((entry) => [entry.key, entry.value]));
      const type = cleanName(fields.get('type'));
      const source = fields.get('source');
      const sourceText = isScalar(source) && typeof source.value === 'string' ? source.value : '';
      if (type === 'bind' || isHostPath(sourceText)) {
        notes.add('bind');
        continue;
      }
      const name = cleanName(source);
      if (name) names.push(name);
    }
    return unique(names);
  }
  if (isMap(node)) return unique(pairs(node).map((entry) => entry.key));
  return [];
}

function referenceNames(node: unknown, notes: Set<ComposeNote>): string[] {
  if (isAlias(node)) {
    notes.add('alias');
    return [];
  }
  if (isSeq(node)) {
    const names: string[] = [];
    for (const item of node.items) {
      if (isAlias(item)) {
        notes.add('alias');
        continue;
      }
      const name = cleanName(item);
      if (name) names.push(name);
    }
    return unique(names);
  }
  if (isMap(node)) return unique(pairs(node).map((entry) => entry.key));
  return [];
}

function declaredNames(node: unknown, notes: Set<ComposeNote>): string[] {
  if (isAlias(node)) {
    notes.add('alias');
    return [];
  }
  return unique(pairs(node).map((entry) => entry.key));
}

function findCycles(services: readonly ComposeService[]): string[][] {
  const deps = new Map(services.map((service) => [service.name, service.dependsOn]));
  const state = new Map<string, 'visiting' | 'done'>();
  const cycles: string[][] = [];
  const visit = (name: string, stack: string[]) => {
    const mark = state.get(name);
    if (mark === 'done') return;
    if (mark === 'visiting') {
      const start = stack.indexOf(name);
      if (start >= 0) cycles.push([...stack.slice(start), name]);
      return;
    }
    state.set(name, 'visiting');
    for (const next of deps.get(name) ?? []) {
      if (deps.has(next)) visit(next, [...stack, name]);
    }
    state.set(name, 'done');
  };
  for (const service of services) visit(service.name, []);
  return cycles.slice(0, COMPOSE_MAX_EACH);
}

/** Names and relationships from one Compose document. Values and host paths are not returned. */
export function readCompose(input: string): ComposeResult {
  const loaded = readYamlDocuments(input);
  if (!loaded.ok) return loaded;
  const notes = new Set<ComposeNote>();
  if (loaded.documents.length > 1) notes.add('extra-documents');
  const doc = loaded.documents[0];
  if (!doc || !isMap(doc.contents)) return { ok: false, error: 'shape' };
  const root = new Map(pairs(doc.contents).map((entry) => [entry.key, entry.value]));
  if (root.has('include')) notes.add('include');
  if (root.has('secrets') || root.has('configs')) notes.add('secrets');
  const networks = declaredNames(root.get('networks'), notes);
  const volumes = declaredNames(root.get('volumes'), notes);
  const serviceNode = root.get('services');
  if (isAlias(serviceNode)) notes.add('alias');
  const servicePairs = isAlias(serviceNode) ? [] : pairs(serviceNode);
  if (
    servicePairs.length > COMPOSE_MAX_EACH ||
    networks.length > COMPOSE_MAX_EACH ||
    volumes.length > COMPOSE_MAX_EACH
  ) {
    return { ok: false, error: 'graph' };
  }
  const knownServices = new Set(servicePairs.map((entry) => entry.key));
  const knownNetworks = new Set(networks);
  const knownVolumes = new Set(volumes);
  const unresolved: ComposeLink[] = [];
  const services: ComposeService[] = servicePairs.map((entry) => {
    const fields = new Map(pairs(entry.value).map((field) => [field.key, field.value]));
    if (
      fields.has('secrets') ||
      fields.has('env_file') ||
      fields.has('environment') ||
      fields.has('command')
    ) {
      notes.add('secrets');
    }
    const dependsOn = referenceNames(fields.get('depends_on'), notes).filter((name) => {
      if (knownServices.has(name)) return true;
      unresolved.push({ from: entry.key, kind: 'service', name });
      return false;
    });
    const serviceNetworks = referenceNames(fields.get('networks'), notes).filter((name) => {
      if (knownNetworks.has(name)) return true;
      unresolved.push({ from: entry.key, kind: 'network', name });
      return false;
    });
    const serviceVolumes = volumeNames(fields.get('volumes'), notes).filter((name) => {
      if (knownVolumes.has(name)) return true;
      unresolved.push({ from: entry.key, kind: 'volume', name });
      return false;
    });
    return {
      name: entry.key,
      dependsOn,
      networks: serviceNetworks,
      volumes: serviceVolumes,
    };
  });
  return {
    ok: true,
    model: {
      services,
      networks,
      volumes,
      unresolved,
      cycles: findCycles(services),
      notes: [...notes],
    },
  };
}
