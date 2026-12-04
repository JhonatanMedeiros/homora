import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { weather as routes } from '@homora/contracts';
import { InputError, errorBody, registerRoute } from '../../core/http/index.js';
import { z } from 'zod';
import { WEATHER_PROVIDER_IDS, WEATHER_UNITS } from '@homora/widgets';
import type { AuditLog } from '../../core/audit.js';
import type { createAuth } from '../auth/index.js';
import { createWeatherService } from './service.js';
import { WeatherProviderError } from './types.js';

const providerParamSchema = z.object({ provider: z.enum(WEATHER_PROVIDER_IDS) }).strict();

const weatherQuerySchema = z
  .object({
    provider: z.enum(WEATHER_PROVIDER_IDS).default('open-meteo'),
    lat: z.coerce.number().finite().min(-90).max(90),
    lon: z.coerce.number().finite().min(-180).max(180),
    unit: z.enum(WEATHER_UNITS).default('metric'),
    name: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

const geocodeQuerySchema = z
  .object({
    provider: z.enum(WEATHER_PROVIDER_IDS).default('open-meteo'),
    q: z.string().trim().min(2).max(100),
    limit: z.coerce.number().int().min(1).max(5).default(5),
  })
  .strict();

function sendWeatherError(reply: FastifyReply, error: unknown) {
  if (error instanceof InputError) return reply.code(400).send(errorBody(error.code));
  if (error instanceof WeatherProviderError) {
    switch (error.code) {
      case 'provider-not-configured':
        return reply.code(400).send(errorBody('weather-provider-not-configured'));
      case 'auth-failed':
        return reply.code(502).send(errorBody('weather-provider-auth-failed'));
      case 'rate-limited':
        return reply.code(429).send(errorBody('weather-rate-limited'));
      case 'provider-unavailable':
      case 'invalid-response':
        return reply.code(502).send(errorBody('weather-provider-unavailable'));
    }
  }
  return reply.code(502).send(errorBody('weather-provider-unavailable'));
}

export function registerWeatherRoutes(
  app: FastifyInstance,
  weather: ReturnType<typeof createWeatherService>,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  /** The session, then the provider: both are checked before the body. */
  const provider = {
    guard: async ({
      params,
      request,
      reply,
    }: {
      params: unknown;
      request: FastifyRequest;
      reply: FastifyReply;
    }) => {
      if (!(await auth.session(request.headers)))
        return reply.code(401).send(errorBody('auth-required'));
      if (!providerParamSchema.safeParse(params).success)
        return reply.code(400).send(errorBody('invalid-weather-provider'));
      return;
    },
  };
  const record = async (request: FastifyRequest, action: string, detail: string) => {
    const session = await auth.session(request.headers);
    audit.record({
      actor: `user:${session?.userId ?? 'unknown'}`,
      action,
      result: 'ok',
      detail,
      ipAddress: request.ip,
    });
  };

  registerRoute(app, routes.providers, () => weather.listProviders());
  registerRoute(
    app,
    routes.setKey,
    async ({ params, body, request, reply }) => {
      const { provider: id } = providerParamSchema.parse(params);
      try {
        const updated = weather.setProviderApiKey(id, body.apiKey);
        await record(request, 'weather-provider-configure', id);
        return updated;
      } catch (error) {
        return sendWeatherError(reply, error);
      }
    },
    provider,
  );
  registerRoute(
    app,
    routes.clearKey,
    async ({ params, request, reply }) => {
      const { provider: id } = providerParamSchema.parse(params);
      try {
        weather.clearProviderApiKey(id);
        await record(request, 'weather-provider-clear', id);
        return { ok: true as const };
      } catch (error) {
        return sendWeatherError(reply, error);
      }
    },
    provider,
  );
  // The providers and units are the weather widget's; the contract names the fields.
  registerRoute(app, { ...routes.geocode, query: geocodeQuerySchema }, async ({ query, reply }) => {
    try {
      return await weather.searchLocations({
        provider: query.provider,
        query: query.q,
        limit: query.limit,
      });
    } catch (error) {
      return sendWeatherError(reply, error);
    }
  });
  registerRoute(
    app,
    { ...routes.forecast, query: weatherQuerySchema },
    async ({ query, reply }) => {
      try {
        return await weather.getWeather({
          provider: query.provider,
          latitude: query.lat,
          longitude: query.lon,
          unit: query.unit,
          name: query.name,
        });
      } catch (error) {
        return sendWeatherError(reply, error);
      }
    },
  );
}
