export type TelemetryConfig = {
  /** A PostHog project token. It only allows sending events. Without one nothing is sent. */
  projectKey?: string;
  host: string;
  blocked: boolean;
};

const DEFAULT_HOST = 'https://us.i.posthog.com';

const isSet = (value?: string) => ['1', 'true'].includes(value?.trim().toLowerCase() ?? '');

/**
 * `HOMORA_POSTHOG_KEY` is the installation's own project; `HOMORA_BUILD_POSTHOG_PROJECT` is what the
 * official image was built with. They are separate so that an empty variable in a Compose file
 * does not erase the built-in one.
 */
export function parseTelemetryConfig(env: NodeJS.ProcessEnv): TelemetryConfig {
  const projectKey = env.HOMORA_POSTHOG_KEY || env.HOMORA_BUILD_POSTHOG_PROJECT || undefined;
  if (projectKey !== undefined && !/^phc_[A-Za-z0-9]{20,100}$/.test(projectKey))
    throw new Error('HOMORA_POSTHOG_KEY must be a PostHog project token (phc_…).');
  const host = env.HOMORA_POSTHOG_HOST || DEFAULT_HOST;
  if (!URL.canParse(host) || new URL(host).protocol !== 'https:')
    throw new Error('HOMORA_POSTHOG_HOST must be an HTTPS address.');
  return {
    projectKey,
    host,
    blocked:
      isSet(env.DO_NOT_TRACK) || isSet(env.HOMORA_TELEMETRY_DISABLED) || Boolean(env.CI?.trim()),
  };
}
