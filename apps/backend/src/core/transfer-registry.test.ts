import { describe, expect, it } from 'vitest';
import { createTransferRegistry, defineTransferSection } from './transfer-registry.js';

type Document = { appearance?: { theme: string }; customCss?: { css: string } };

const state: { css?: string } = {};
const customCss = defineTransferSection<Document, 'customCss'>('customCss', () =>
  state.css === undefined ? undefined : { css: state.css },
);

describe('transfer registry', () => {
  it('collects the sections modules contribute and leaves out empty ones', () => {
    const registry = createTransferRegistry<Document>();
    registry.register(
      defineTransferSection<Document, 'appearance'>('appearance', () => ({ theme: 'dark' })),
    );
    registry.register(customCss);
    expect(registry.read()).toEqual({ appearance: { theme: 'dark' } });
    state.css = 'body{}';
    expect(registry.read()).toEqual({
      appearance: { theme: 'dark' },
      customCss: { css: 'body{}' },
    });
  });

  it('refuses two sections with the same key', () => {
    const registry = createTransferRegistry<Document>();
    registry.register(
      defineTransferSection<Document, 'appearance'>('appearance', () => ({ theme: 'light' })),
    );
    expect(() =>
      registry.register(
        defineTransferSection<Document, 'appearance'>('appearance', () => ({ theme: 'light' })),
      ),
    ).toThrow(/Duplicate/u);
  });
});
