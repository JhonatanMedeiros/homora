export const en = {
  'settings.section.privacy': 'Privacy',
  'settings.section.privacyHint': 'What leaves this installation',
  'privacy.title': 'Error reports',
  'privacy.hint': 'Saved on the server',
  'privacy.errors': 'Send error reports',
  'privacy.errorsHint':
    'Helps fix bugs. Sends the error type, where in the code it happened, the Homora version and a random installation id to PostHog. Never error messages, addresses, host names, service names or account data.',
  'privacy.unavailable':
    'This installation has no error reporting project configured, so nothing can be sent.',
  'privacy.blocked':
    'DO_NOT_TRACK, HOMORA_TELEMETRY_DISABLED or CI is set on the server, so nothing is sent.',
} as const;
