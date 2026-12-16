import { appearance as routes } from '@homora/contracts';
import { THEME_FILE_MAX_BYTES } from '@homora/shared';
import type { FastifyInstance } from 'fastify';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { AppearanceStore } from './appearance.js';
import type { ThemeFiles } from './theme-files.js';

const STATUS = {
  'theme-file-invalid': 400,
  'theme-file-version': 400,
  'image-storage-unavailable': 503,
  'image-too-large': 413,
  'image-unsupported': 415,
  'image-animated': 415,
  'image-invalid': 415,
} as const;

/** Theme files and their stylesheets. Nothing here changes what any screen looks like. */
export function registerThemeRoutes(
  app: FastifyInstance,
  files: ThemeFiles,
  appearance: AppearanceStore,
) {
  registerRoute(app, routes.themeFile, async ({ query, reply }) => {
    const include = { wallpaper: query.wallpaper === 'on', css: query.css === 'on' };
    const file = await files.write(query.theme, query.name, include);
    return file ?? reply.code(404).send(errorBody('theme-missing'));
  });

  registerRoute(app, routes.themeCss, ({ params, reply }) => {
    const css = appearance.themes.css(params.id);
    return css === undefined ? reply.code(404).send(errorBody('theme-missing')) : { css };
  });

  // Encapsulated: only the import takes a body this large.
  void app.register(async (scope) => {
    scope.setErrorHandler((error, _request, reply) => {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 413) return reply.code(413).send(errorBody('theme-file-too-large'));
      if (status === 400) return reply.code(400).send(errorBody('theme-file-invalid'));
      return reply.send(error);
    });
    registerRoute(
      scope,
      routes.inspectTheme,
      async ({ body, reply }) => {
        const result = await files.inspect(body);
        if (typeof result === 'string') return reply.code(STATUS[result]).send(errorBody(result));
        return result;
      },
      { bodyLimit: THEME_FILE_MAX_BYTES },
    );
  });
}
