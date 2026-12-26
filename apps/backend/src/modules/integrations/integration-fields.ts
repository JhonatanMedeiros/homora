import { integrationDefinitions, type IntegrationDefinition } from '@homora/integrations';

export {
  integrationTypeSchema,
  integrationTypes,
  publicBooleanShape,
  publicFieldKeys,
  publicFieldShape,
} from '@homora/contracts';

export const definitionOf = (type: string): IntegrationDefinition | undefined =>
  integrationDefinitions.find((definition) => definition.type === type);
export const publicFieldsOf = (type: string) =>
  definitionOf(type)?.fields.filter(({ kind }) => kind === 'text') ?? [];
export const hasField = (type: string, kind: string) =>
  !!definitionOf(type)?.fields.some((field) => field.kind === kind);
