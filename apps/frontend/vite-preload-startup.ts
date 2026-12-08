import type { Plugin } from 'vite';

/**
 * Things every first visit needs but the app only asks for once its script runs, each costing a
 * round trip: the language, chosen the way `src/i18n` does, the Latin font and the session check.
 */
export function preloadStartup(): Plugin {
  return {
    name: 'homora-preload-startup',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const outputs = Object.values(bundle ?? {});
        const url = (what: string, test: (output: (typeof outputs)[number]) => boolean) => {
          const output = outputs.find((candidate) => test(candidate));
          if (!output) throw new Error(`Nothing was built for ${what}.`);
          return `/${output.fileName}`;
        };
        const language = (source: string) =>
          JSON.stringify(
            url(
              source,
              (output) =>
                output.type === 'chunk' && Boolean(output.facadeModuleId?.endsWith(source)),
            ),
          );
        const font = url('the Latin font', (output) =>
          /\/geist-latin-wght-normal-[^/]+\.woff2$/.test(`/${output.fileName}`),
        );
        // The public status page never checks the session.
        const script = `try{var d=document,p=function(r,h,a){var k=d.createElement('link');k.rel=r;k.href=h;k.crossOrigin='';if(a)k.as=a;d.head.appendChild(k)};if(location.pathname!=='/status')p('preload','/api/auth/status','fetch');var l=localStorage.getItem('homora-locale')||navigator.language;p('modulepreload',/^pt/i.test(l)?${language('src/i18n/pt-br.ts')}:${language('src/i18n/en.ts')})}catch(e){}`;
        return [
          {
            tag: 'link',
            attrs: { rel: 'preload', href: font, as: 'font', type: 'font/woff2', crossorigin: '' },
            injectTo: 'head',
          },
          { tag: 'script', children: script, injectTo: 'head' },
        ];
      },
    },
  };
}
