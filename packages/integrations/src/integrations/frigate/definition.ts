import type { CodeDefinition } from '../../integration-manifest.js';
import { urlField } from '../fields.js';

export const frigateDefinition: CodeDefinition = {
  kind: 'code',
  type: 'frigate',
  label: 'Frigate',
  mark: 'FR',
  brandIcon: 'frigate',
  capabilities: ['camera-status'],
  fields: [
    urlField({
      httpsOnly: true,
      help: 'The HTTPS address of the authenticated Frigate port (8971 by default), never the unauthenticated port 5000. For a self-signed certificate, attach its CA below.',
      errorCode: 'https-url-required',
    }),
    {
      key: 'username',
      kind: 'text',
      label: 'User',
      labelKey: 'frigate.username',
      help: 'A dedicated Frigate user with the viewer role. Do not use an admin account.',
      required: true,
      maxLength: 64,
      pattern: '[A-Za-z0-9._-]{1,64}',
      identity: true,
      errorCode: 'invalid-config',
    },
    {
      key: 'secret',
      kind: 'secret',
      label: 'Password',
      labelKey: 'frigate.password',
      required: true,
      maxLength: 256,
      errorCode: 'invalid-token',
    },
    {
      key: 'cookieName',
      kind: 'text',
      label: 'Session cookie name',
      labelKey: 'frigate.cookieName',
      help: 'Only if you changed auth.cookie_name in Frigate. Empty means frigate_token.',
      required: false,
      maxLength: 64,
      pattern: '[a-z_]{1,64}',
      errorCode: 'invalid-config',
    },
  ],
  widgetFields: [
    { id: 'camerasOnline', label: 'frigate.camerasOnline' },
    { id: 'events', label: 'frigate.events' },
    { id: 'eventTypes', label: 'frigate.field.eventTypes' },
    { id: 'reconnects', label: 'frigate.reconnects' },
    { id: 'stalls', label: 'frigate.stalls' },
    { id: 'cameras', label: 'frigate.field.cameras' },
  ],
  display: 'custom',
};
