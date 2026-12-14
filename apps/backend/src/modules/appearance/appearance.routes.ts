import { appearance as routes } from '@homora/contracts';
import { ERROR_MESSAGES, errorBody, registerRoute } from '../../core/http/index.js';
import type { FastifyInstance } from 'fastify';
import {
  IMAGE_MAX_BYTES,
  IMAGE_NAME,
  IMAGE_DIM_MAX,
  IMAGE_DIM_STEP,
  contrastProblems,
  pageLooks,
  parseAppearance,
  wallpaperSchedules,
  type Appearance,
  type AppearanceState,
  type ObservedWeather,
  type Personalization,
} from '@homora/shared';
import type { createAuth } from '../auth/index.js';
import type { AuditLog } from '../../core/audit.js';
import type { AppearanceStore } from './appearance.js';
import type { AssetStore } from './asset-store.js';
import { ImageRejected, processBackgroundImage, type BackgroundStore } from './background-image.js';
import { acceptImageBytes } from './image-upload.js';

type Auth = ReturnType<typeof createAuth>;

/** Reads what a weather widget already fetched; it never calls a provider. */
export type WeatherReading = (widgetId: number) => ObservedWeather | null;

/** The schedules a screen runs, with the readings of the weather widgets they name. */
function schedules(
  state: AppearanceState,
  lookup: AppearanceStore['lookup'],
  read?: WeatherReading,
) {
  const wallpapers = wallpaperSchedules(state, lookup);
  if (!wallpapers || !read) return wallpapers;
  const plans = [wallpapers.plan, ...Object.values(wallpapers.pages ?? {})];
  const readings = plans.flatMap((plan) => {
    const id = plan?.weatherWidgetId;
    const reading = id === undefined ? null : read(id);
    return reading ? [[String(id), reading] as const] : [];
  });
  return readings.length > 0
    ? { ...wallpapers, weather: Object.fromEntries(readings) }
    : wallpapers;
}

const summary = (a: Appearance) =>
  `accent:${a.accent === 'custom' ? a.customAccent : a.accent} background:${a.image ? 'image' : a.background} opacity:${a.cardOpacity} blur:${a.blur ? 'on' : 'off'}`;

const contrastBody = (appearance: Appearance) => ({
  code: 'appearance-contrast' as const,
  error: ERROR_MESSAGES['appearance-contrast'],
  problems: contrastProblems(appearance),
});

/**
 * Authenticated read/write of the instance appearance. There is deliberately no MCP tool and no
 * agent scope for it: agents never change how Homora looks.
 */
export function registerAppearanceRoutes(
  app: FastifyInstance,
  appearance: AppearanceStore,
  auth: Auth,
  audit: AuditLog,
  background?: BackgroundStore,
  assets?: AssetStore,
  weather?: WeatherReading,
) {
  const actor = async (headers: Parameters<Auth['session']>[0]) => {
    const session = await auth.session(headers);
    return session ? `user:${session.userId}` : 'user:unknown';
  };

  /** The look every screen shows, which theme it comes from and the pages that differ. */
  const view = () => {
    const state = appearance.state();
    const { activeThemeId, themes } = state;
    const looks = pageLooks(state, appearance.lookup);
    const personalization: Personalization = {};
    if (activeThemeId !== null) {
      const name = themes.find((theme) => theme.id === activeThemeId)?.name;
      personalization.activeTheme =
        name === undefined ? { id: activeThemeId } : { id: activeThemeId, name };
    }
    if (Object.keys(looks).length > 0) personalization.pages = looks;
    const wallpapers = schedules(state, appearance.lookup, weather);
    if (wallpapers) personalization.wallpapers = wallpapers;
    const current = { appearance: appearance.effective() };
    return Object.keys(personalization).length > 0 ? { ...current, personalization } : current;
  };
  /**
   * Writing from the editor in Settings replaces what is on screen with the own look, and leaves
   * whatever theme was in use. The old picture file goes with the look that referred to it.
   */
  const adoptOwn = async (next: Appearance) => {
    const previous = appearance.get().image?.name;
    appearance.save({ own: next, activeThemeId: null });
    if (previous && previous !== next.image?.name) await background?.remove();
  };

  registerRoute(app, routes.read, view);

  registerRoute(app, routes.save, async ({ body, request, reply }) => {
    const parsed = parseAppearance(body);
    if (!parsed) return reply.code(400).send(errorBody('invalid-data'));
    const stored = appearance.effective();
    let next = parsed;
    if (parsed.image) {
      // The file facts are measured by the server; a client may only change how it is shown.
      if (!stored.image) return reply.code(400).send(errorBody('invalid-data'));
      next = {
        ...parsed,
        image: { ...stored.image, dim: parsed.image.dim, position: parsed.image.position },
      };
    } else if (stored.image) {
      // Removing the picture goes through its own endpoint so the file is deleted too.
      return reply.code(400).send(errorBody('invalid-data'));
    }
    if (contrastProblems(next).length > 0) return reply.code(422).send(contrastBody(next));
    await adoptOwn(next);
    audit.record({
      actor: await actor(request.headers),
      action: 'appearance-update',
      result: 'ok',
      detail: summary(next),
      ipAddress: request.ip,
    });
    return view();
  });

  registerRoute(app, routes.reset, async ({ request }) => {
    appearance.reset();
    await background?.remove();
    audit.record({
      actor: await actor(request.headers),
      action: 'appearance-reset',
      result: 'ok',
      ipAddress: request.ip,
    });
    return view();
  });

  // Encapsulated: the raw-bytes parser and the size limit apply to the picture routes only.
  void app.register(async (scope) => {
    acceptImageBytes(scope);

    registerRoute(
      scope,
      routes.setBackground,
      async ({ request, reply }) => {
        if (!background) return reply.code(503).send(errorBody('image-storage-unavailable'));
        if (!Buffer.isBuffer(request.body))
          return reply.code(415).send(errorBody('image-unsupported'));
        let processed;
        try {
          processed = await processBackgroundImage(request.body);
        } catch (error) {
          if (error instanceof ImageRejected)
            return reply
              .code(error.code === 'image-too-large' ? 413 : 415)
              .send(errorBody(error.code));
          throw error;
        }
        const current = appearance.effective();
        const image = {
          name: processed.name,
          dim: current.image?.dim ?? 40,
          position: current.image?.position ?? ('fill' as const),
          average: processed.average,
          width: processed.width,
          height: processed.height,
          bytes: processed.bytes,
          originalBytes: processed.originalBytes,
        };
        // Start from the user's dimming and fade further until the picture keeps text readable.
        const next: Appearance = { ...current, image: { ...image } };
        while (contrastProblems(next).length > 0 && next.image!.dim < IMAGE_DIM_MAX)
          next.image = { ...next.image!, dim: next.image!.dim + IMAGE_DIM_STEP };
        if (contrastProblems(next).length > 0) return reply.code(422).send(contrastBody(next));
        await background.write(processed.data);
        appearance.save({ own: next, activeThemeId: null });
        audit.record({
          actor: await actor(request.headers),
          action: 'appearance-update',
          result: 'ok',
          detail: `image:set ${Math.round(processed.bytes / 1024)}KB`,
          ipAddress: request.ip,
        });
        return view();
      },
      { bodyLimit: IMAGE_MAX_BYTES },
    );

    registerRoute(scope, routes.removeBackground, async ({ request }) => {
      const current = appearance.effective();
      if (current.image) {
        await adoptOwn({ ...current, image: null });
        audit.record({
          actor: await actor(request.headers),
          action: 'appearance-update',
          result: 'ok',
          detail: 'image:removed',
          ipAddress: request.ip,
        });
      } else await background?.remove();
      return view();
    });

    registerRoute(scope, routes.background, async ({ params, reply }) => {
      const { name } = params;
      if (!IMAGE_NAME.test(name)) return reply.code(404).send(errorBody('not-found'));
      const id = name.slice(0, -'.webp'.length);
      // A library picture has its own file; otherwise only the background in use is served.
      const data = assets?.row(id)
        ? await assets.read(id)
        : appearance.get().image?.name === name
          ? await background?.read()
          : null;
      if (!data) return reply.code(404).send(errorBody('not-found'));
      // The name changes with every upload, so the browser may keep this one for good.
      return reply
        .header('Content-Type', 'image/webp')
        .header('Cache-Control', 'private, max-age=31536000, immutable')
        .header('X-Content-Type-Options', 'nosniff')
        .header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
        .send(data);
    });
  });
}
