import type { Plugin } from 'vite';

/**
 * The app asks for its language only once the main script runs, which would add a round trip.
 * This asks for it from the HTML, in parallel, choosing the language the way `src/i18n` does.
 */
export function preloadLocale(): Plugin {
  return {
    name: 'homora-preload-locale',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const fileOf = (source: string) => {
          const chunk = Object.values(bundle ?? {}).find(
            (output) => output.type === 'chunk' && output.facadeModuleId?.endsWith(source),
          );
          if (!chunk) throw new Error(`No chunk for ${source}.`);
          return JSON.stringify(`/${chunk.fileName}`);
        };
        const script = `try{var l=localStorage.getItem('homora-locale')||navigator.language;var k=document.createElement('link');k.rel='modulepreload';k.crossOrigin='';k.href=/^pt/i.test(l)?${fileOf('src/i18n/pt-br.ts')}:${fileOf('src/i18n/en.ts')};document.head.appendChild(k)}catch(e){}`;
        return [{ tag: 'script', children: script, injectTo: 'head' }];
      },
    },
  };
}
