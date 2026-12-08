import { ConfigurationError } from './checks-file.js';
import { createLocalCapacityCollector, type CapacityMount } from './capacity.js';

/** Paths never leave the agent. Parsing and validation complete before collection starts. */
export function parseCapacityFile(text: string): CapacityMount[] {
  if (Buffer.byteLength(text) > 32 * 1024)
    throw new ConfigurationError('Capacity file is larger than 32 KiB.');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ConfigurationError('Capacity file is not valid JSON.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new ConfigurationError('Invalid capacity file.');
  const data = value as Record<string, unknown>;
  if (
    Object.keys(data).some((key) => key !== 'version' && key !== 'mounts') ||
    data.version !== 1 ||
    !Array.isArray(data.mounts)
  )
    throw new ConfigurationError('Invalid capacity file.');
  const mounts: CapacityMount[] = [];
  for (const mount of data.mounts) {
    if (!mount || typeof mount !== 'object' || Array.isArray(mount))
      throw new ConfigurationError('Invalid capacity mount.');
    const item = mount as Record<string, unknown>;
    if (
      Object.keys(item).some((key) => key !== 'key' && key !== 'path') ||
      typeof item.key !== 'string' ||
      typeof item.path !== 'string'
    )
      throw new ConfigurationError('Invalid capacity mount.');
    mounts.push({ key: item.key, path: item.path });
  }
  try {
    createLocalCapacityCollector(mounts);
  } catch {
    throw new ConfigurationError('Invalid capacity mounts.');
  }
  return mounts;
}
