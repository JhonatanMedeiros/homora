import type { CodeDefinition } from '../../integration-manifest.js';
import { urlField } from '../fields.js';

const email = '[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\\.[A-Za-z]{2,24}';

export const beszelDefinition: CodeDefinition = {
  kind: 'code',
  type: 'beszel',
  label: 'Beszel',
  mark: 'BZ',
  brandIcon: 'beszel',
  capabilities: ['host-summary'],
  fields: [
    urlField({
      httpsOnly: true,
      help: 'The HTTPS address of the Beszel hub. Plain HTTP is not supported. For a private or self-signed certificate, attach its CA below.',
      errorCode: 'https-url-required',
    }),
    {
      key: 'identity',
      kind: 'text',
      label: 'Account email',
      labelKey: 'beszel.identity',
      help: 'Email of a dedicated readonly user. Share each system with that user. Leave SHARE_ALL_SYSTEMS, MFA_OTP and DISABLE_PASSWORD_AUTH off. This email is not a password.',
      required: true,
      maxLength: 254,
      pattern: email,
      identity: true,
      errorCode: 'invalid-config',
    },
    {
      key: 'secret',
      kind: 'secret',
      label: 'Password',
      labelKey: 'beszel.password',
      required: true,
      maxLength: 256,
      errorCode: 'invalid-token',
    },
  ],
  widgetFields: [
    { id: 'up', label: 'beszel.up' },
    { id: 'down', label: 'beszel.down' },
    { id: 'paused', label: 'beszel.paused' },
    { id: 'pending', label: 'beszel.pending' },
    { id: 'stale', label: 'beszel.stale' },
    { id: 'unknown', label: 'beszel.unknown' },
  ],
  display: 'custom',
};
