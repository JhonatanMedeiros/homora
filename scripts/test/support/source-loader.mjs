import { register } from 'node:module';

// Lets script tests import backend and package sources with Node's type stripping: backend code
// imports './x.js' (resolved to .ts by TypeScript), and workspace packages are read from source
// through the `@homora/source` condition, as in Vitest, so no package needs to be built first.
export function registerSourceLoader() {
  register(
    'data:text/javascript,' +
      encodeURIComponent(`export async function resolve(specifier, context, next) {
      const withSource = { ...context, conditions: ['@homora/source', ...context.conditions] };
      try { return await next(specifier, withSource); }
      catch (error) {
        if (specifier.startsWith('.') && specifier.endsWith('.js')) {
          return next(specifier.slice(0, -3) + '.ts', withSource);
        }
        throw error;
      }
    }`),
  );
}
