import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setLocale } from '@/i18n/index';
import { isWriteScope, PROFILES, SCOPES, scopeHint, scopeLabel } from './agent-model';

describe('the network scope', () => {
  const option = SCOPES.find((scope) => scope.id === 'network:read');
  beforeAll(() => setLocale('en'));
  afterAll(() => setLocale('pt-BR'));

  it('is offered as a reading permission with its own words', () => {
    expect(option).toBeDefined();
    expect(isWriteScope('network:read')).toBe(false);
    expect(scopeLabel('network:read')).toBe('Read network availability and impact');
    expect(scopeHint(option!)).toContain('Never addresses');
  });

  it('is chosen by hand: no ready-made set includes it', () => {
    expect(PROFILES.read).not.toContain('network:read');
    expect(PROFILES.suggest).not.toContain('network:read');
  });
});
