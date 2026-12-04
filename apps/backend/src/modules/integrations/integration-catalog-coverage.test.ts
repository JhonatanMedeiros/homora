import { expect, it } from 'vitest';
import { integrationDefinitions } from '@homora/integrations';
import { integrationRegistry } from './integration-registry.js';
import { BRAND_ICON_NAMES } from '@homora/icons';

it('registers every built-in definition with matching metadata and a bundled icon', () => {
  const definitions = integrationDefinitions.map(({ type }) => type).sort();
  expect(
    integrationRegistry
      .list()
      .map(({ type }) => type)
      .sort(),
  ).toEqual(definitions);
  const brandIcons = new Set<string>(BRAND_ICON_NAMES);
  for (const definition of integrationDefinitions) {
    expect(integrationRegistry.get(definition.type)?.definition).toBe(definition);
    expect(!definition.brandIcon || brandIcons.has(definition.brandIcon)).toBe(true);
  }
});
