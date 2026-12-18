import type { FastifyReply, FastifyRequest } from 'fastify';
import { legacyApiErrorMessages } from '@homora/integrations';

/**
 * API errors: each error response has a stable `code` (translated by the frontend) and an
 * `error` with the default message in English, useful for clients that do not translate.
 * Internal details, paths and third-party texts never enter the response.
 */
export const ERROR_MESSAGES = {
  'auth-required': 'Authentication required.',
  'origin-not-allowed': 'Origin not allowed.',
  'not-found': 'Not found.',
  'internal-error': 'An unexpected server error occurred.',
  'invalid-data': 'Invalid data.',
  'invalid-query': 'Invalid query.',
  'image-too-large': 'The image is larger than 2 MB.',
  'image-unsupported': 'Use a JPG, PNG or WebP image.',
  'image-animated': 'Animated images are not supported.',
  'image-invalid': 'The image could not be read.',
  'image-storage-unavailable': 'Background images are not available on this server.',
  'icon-batch-too-large':
    'These files are too large or too many. Send up to 6 MB and 100 icons at a time.',
  'icon-archive-invalid': 'This ZIP file cannot be read safely.',
  'icon-name': 'Another icon already has this name.',
  'icon-limit': 'The icon library is full. Remove an icon first.',
  'icon-in-use': 'Cards still use this icon. Choose what they show instead.',
  'icon-rejected': 'This file cannot be used as an icon.',
  'icon-storage-unavailable': 'Uploaded icons are not available on this server.',
  'custom-css-invalid': 'The CSS was not saved because it uses something that is not allowed.',
  'invalid-page-name': 'Provide a page name with 1 to 40 characters.',
  'page-exists': 'A page with this name already exists.',
  'page-limit': 'Homora supports up to 12 pages.',
  'device-limit': 'Remove a device before adding another (maximum 20).',
  'page-not-found': 'Page not found.',
  'page-last': 'The last page cannot be deleted.',
  'page-move-required': 'Choose the page that receives this page’s groups.',
  'invalid-page-order': 'Invalid page order.',
  'appearance-contrast': 'This appearance would make text or controls hard to read.',
  'appearance-stale': 'The appearance was changed somewhere else. Reload it before saving.',
  'appearance-asset-missing': 'A picture this appearance uses is no longer available.',
  'theme-missing': 'This theme no longer exists.',
  'page-missing': 'This page no longer exists.',
  'wallpaper-in-use': 'A theme, page or schedule still uses that wallpaper.',
  'theme-name': 'Another theme already has this name.',
  'theme-limit': 'The catalog is full. Delete a theme first.',
  'theme-file-invalid': 'This file is not a valid Homora theme.',
  'theme-file-version': 'This theme file needs a newer version of Homora.',
  'theme-file-too-large': 'The theme file is larger than 4 MB.',
  'invalid-decision': 'Invalid decision.',
  'invalid-card-order': 'Invalid card order.',
  'invalid-group-order': 'Invalid group order.',
  'invalid-columns': 'Choose between 1 and 6 columns, or automatic.',
  'invalid-group-name': 'Provide a group name with up to 40 characters.',
  'integration-rows-limit': 'The integration returned too many rows.',
  'inventory-too-large': 'The inventory exceeds the 1 MiB limit.',
  'source-limit': 'Remove a source before adding another (maximum 10).',
  'discovery-stale': 'The inventory is unavailable or changed. Review it again.',
  'discovery-disabled': 'Docker discovery is not enabled.',
  'agent-check-unavailable': 'The agent does not report this check, or its source is revoked.',
  'agent-check-exists': 'This check is already a monitor.',
  'capacity-disabled': 'Capacity collection is not enabled for this source.',
  'docker-state-disabled': 'Container state is not enabled for this source.',
  'docker-unavailable':
    'Could not read the Docker containers. Check HOMORA_DOCKER_HOST and the proxy.',
  'docker-invalid-response': 'Docker returned an unexpected response.',
  'invalid-widget': 'Provide a valid integration and name.',
  'invalid-alias': 'Use 1 to 63 lowercase letters, digits and hyphens.',
  'alias-exists': 'This alias is already in use.',
  'invalid-url': 'Provide a valid URL.',
  'url-too-long': 'The address exceeds 2048 characters once encoded.',
  'https-url-required': 'Provide a valid HTTPS URL.',
  'invalid-token': 'Provide a valid token.',
  'invalid-credentials': 'Provide a valid username and password.',
  'invalid-config': 'Provide valid values for this integration.',
  'invalid-entity': 'Provide a valid entity identifier.',
  'invalid-status-page': 'Provide a valid status page identifier.',
  'invalid-name-or-type': 'Provide a valid name and type.',
  'invalid-name-or-category': 'Provide a valid name and category.',
  'invalid-host': 'Choose an existing host inventory connection.',
  'invalid-links': 'Provide up to 10 valid HTTP or HTTPS addresses without credentials.',
  'invalid-link-type': 'Provide a type name with up to 24 characters and a color.',
  'link-type-exists': 'A type with this name already exists.',
  'link-type-limit': 'Homora supports up to 20 address types.',
  'link-type-not-found': 'Address type not found.',
  'dependency-self': 'A service cannot depend on itself.',
  'dependency-cycle': 'This would create a circular dependency.',
  'dependency-limit': 'A service can have at most 50 dependencies.',
  'invalid-ca': 'Invalid CA certificate.',
  'secret-required': 'Enter the secret again when changing the address or its identity.',
  'service-not-found': 'Service not found.',
  'incident-not-found': 'Incident not found.',
  'update-not-found': 'Update not found.',
  'manual-incident-open':
    'This monitor already has an open reported incident. Add an update to it instead.',
  'incident-not-open': 'The incident is no longer open.',
  'alert-rule-conflict': 'The alert rule changed. Reload and review it.',
  'report-cannot-resolve': 'A new incident cannot start as resolved.',
  'too-many-updates': 'This incident already has 100 updates.',
  'update-not-deletable': 'The report and the update that resolved it can be edited, not deleted.',
  'heartbeat-not-found': 'Heartbeat not found.',
  'heartbeat-conflict': 'This event conflicts with an existing event or execution.',
  'heartbeat-disabled': 'This heartbeat is disabled.',
  'heartbeat-backlog': 'Heartbeat reconciliation is in progress. Try again.',
  'heartbeat-rate-limit': 'Too many heartbeat requests. Try again later.',
  'heartbeat-invalid-schedule': 'Provide a valid heartbeat schedule.',
  'probe-not-found': 'Probe not found.',
  'invalid-probe-name': 'Provide a name for the probe.',
  'invalid-probe-address':
    'Provide an HTTP or HTTPS address without credentials, query or fragment.',
  'invalid-probe-option': 'One of the probe options is not valid.',
  'invalid-probe-reference':
    'Only a probe that Homora checks itself can be a connectivity reference.',
  'maintenance-overlap': 'This service already has maintenance scheduled in that period.',
  'maintenance-not-found': 'Maintenance window not found.',
  'backup-not-found': 'Backup copy not found next to the database.',
  'rehearsal-busy': 'A restore rehearsal is already running. Wait for it to finish.',
  'group-not-found': 'Group not found.',
  'group-exists': 'A group with this name already exists.',
  'group-not-empty': 'Move or remove this group’s cards before deleting it.',
  'integration-not-found': 'Integration not found.',
  'integration-unavailable': 'Integration unavailable.',
  'integration-type-unavailable': 'Integration type unavailable.',
  'integration-has-widgets': 'Remove the linked widgets before deleting the integration.',
  'integration-save-failed': 'Could not save the integration.',
  'integration-test-failed':
    'Could not test the integration. Check the connection, permissions and certificate.',
  'integration-query-failed':
    'Could not query the integration. Check the connection, permissions and certificate.',
  'integration-changed': 'The integration changed while it was being queried. Try again.',
  'widget-not-found': 'Widget not found.',
  'widget-limit': 'This page already has the most widgets it can hold.',
  'invalid-summary-layout': 'Check the arrangement of the Summary and try again.',
  'summary-layout-conflict': 'The Summary was changed somewhere else. Reload and try again.',
  'policy-blocked': 'Blocked by network policy.',
  'feed-fetch-failed': 'Could not fetch this feed.',
  'feed-parse-failed': 'Could not parse this feed as RSS 2.0 or Atom 1.0.',
  'resource-link-not-found': 'This card is not linked to a resource.',
  'account-exists': 'Account already configured.',
  'account-setup-failed':
    'Could not create the account. Check the name and email, and use a password with at least 8 characters.',
  'invalid-current-password': 'The current password is incorrect.',
  'invalid-new-password': 'Use a new password with at least 8 characters.',
  'invalid-profile': 'Provide a name with up to 80 characters.',
  'invalid-email': 'Enter a valid email address.',
  'email-unchanged': 'This is already your email address.',
  'too-many-attempts': 'Too many attempts. Try again later.',
  'two-factor-invalid-code': 'The code is not valid.',
  'two-factor-challenge-expired': 'The sign-in step expired. Enter your password again.',
  'two-factor-locked': 'Too many wrong codes. Try again later.',
  'two-factor-already-enabled': 'Two-factor authentication is already on.',
  'two-factor-not-enabled': 'Two-factor authentication is not on.',
  'session-not-fresh': 'Sign in again to make this change.',
  'oidc-unavailable': 'The sign-in provider is not reachable. Use your password instead.',
  'oidc-sign-in-failed': 'The sign-in provider was not accepted.',
  'oidc-wrong-origin':
    'Open Homora at the address configured for the sign-in provider and try again.',
  'oidc-already-linked': 'An identity is already linked. Remove it first.',
  'oidc-invalid-issuer': 'The issuer must be an HTTPS URL without credentials, query or fragment.',
  'oidc-confirm-issuer': 'Changing the issuer removes the linked identity. Confirm to continue.',
  'oidc-auto-unavailable': 'Automatic redirect needs a working provider with a linked identity.',
  'oidc-unreadable':
    'The saved sign-in provider cannot be read. Remove it or restore the encryption key.',
  'oidc-link-failed': 'The identity could not be linked.',
  'oidc-not-configured': 'No sign-in provider is configured.',
  'passkey-sign-in-failed': 'The passkey was not accepted.',
  'passkey-challenge-expired': 'The passkey request expired. Try again.',
  'passkey-registration-failed': 'The passkey could not be added.',
  'passkey-not-found': 'Passkey not found.',
  'invalid-passkey-name': 'Provide a name with up to 60 characters.',
  'too-many-requests': 'Too many requests. Try again later.',
  'notification-delivery-failed': 'Notification delivery failed.',
  'session-not-found': 'Session not found.',
  'identity-invalid': 'Invalid identity or scopes.',
  'identity-not-found': 'Identity not found.',
  'proposal-limit': 'The agent has reached its pending proposal limit.',
  'proposal-unavailable': 'Proposal unavailable.',
  'proposal-target-gone': 'The target of this proposal no longer exists.',
  'proposal-not-stale': 'The proposal is already up to date.',
  'batch-conflict': 'The changes in this batch conflict. No changes were applied.',
  'config-changed': 'The configuration changed. Review it again.',
  'revert-superseded':
    'This was changed again since it was approved, so it cannot be undone automatically.',
  'revert-unsupported': 'This change cannot be undone automatically.',
  'invalid-weather-provider': 'Unsupported weather provider.',
  'weather-provider-keyless': 'This weather provider does not use an API key.',
  'invalid-weather-api-key': 'Provide a valid weather API key.',
  'weather-provider-not-configured': 'Weather provider credentials are not configured.',
  'weather-provider-auth-failed': 'Weather provider rejected credentials.',
  'weather-rate-limited': 'Weather provider rate limit exceeded.',
  'weather-provider-unavailable': 'Weather provider is unavailable.',
  'vault-unavailable': 'Credential vault is unavailable.',
  'knowledge-not-found': 'Record not found.',
  'knowledge-conflict': 'This was changed somewhere else. Reload and try again.',
  'knowledge-secret':
    'The text looks like it contains a password, token or key. Remove it and try again.',
  'resolution-exists': 'This incident already has a recorded solution.',
  'incident-not-resolved': 'Record a solution after the incident is resolved.',
  'runbook-archived': 'This runbook is archived.',
  'runbook-referenced': 'This runbook is still referenced. Archive it, or remove the references.',
  'run-finished': 'This run is already finished.',
  'run-active': 'Finish the run before deleting it.',
  ...legacyApiErrorMessages,
  'inventory-not-found': 'Inventory record not found.',
  'inventory-conflict': 'This was changed somewhere else. Reload and try again.',
  'inventory-invalid': 'Check the values and try again.',
  'inventory-limit': 'The inventory limit for this kind of record was reached.',
  'inventory-duplicate-name': 'A record with this name already exists.',
  'inventory-category-in-use': 'Move its items to another category before deleting it.',
  'inventory-category-kind': 'Choose a category of the same kind: equipment or component.',
  'inventory-invalid-target': 'That item cannot be used as the destination.',
  'inventory-cycle': 'This would place an item inside itself.',
  'inventory-installed': 'This part is already installed. Remove or transfer it first.',
  'inventory-not-installed': 'This part is not installed.',
  'inventory-slot-taken': 'Another part already occupies that slot.',
  'inventory-date-order': 'The date is earlier than the previous movement of this part.',
  'inventory-has-components': 'Remove or transfer the installed parts first.',
  'inventory-archived': 'This item is archived. Restore it first.',
  'inventory-confirmation': 'The impact changed. Review it and confirm again.',
  'inventory-restore-conflict': 'A rack position or address is taken. Restore without it.',
  'inventory-rack-overlap': 'Those rack units are already occupied.',
  'inventory-rack-bounds': 'The item does not fit inside the rack.',
  'inventory-rack-not-empty': 'Remove the items from the rack first.',
  'inventory-location-cycle': 'A place cannot be inside itself.',
  'inventory-location-not-empty': 'Move or remove what this place contains first.',
  'inventory-invalid-address': 'Provide a valid IPv4 or IPv6 address or subnet.',
  'inventory-address-conflict': 'This address is already recorded in this network.',
  'inventory-outside-subnet': 'The address is not a usable address of this subnet.',
  'inventory-subnet-overlap':
    'This subnet overlaps another one in the same network. Use a separate network for an intentional overlap.',
  'inventory-network-not-empty': 'Release the recorded addresses first.',
  'inventory-source-unavailable': 'The source cannot be read right now. Nothing was changed.',
  'inventory-suggestion-stale': 'The source changed. Review the suggestion again.',
  'inventory-import-invalid': 'The file cannot be imported as it is. Review the preview.',
  'inventory-import-stale': 'The inventory changed since the preview. Review it again.',
} as const;

export type ErrorCode = keyof typeof ERROR_MESSAGES;

/** Standard body for an error response. */
export const errorBody = (code: ErrorCode) => ({ code, error: ERROR_MESSAGES[code] });

/**
 * User input error that can be displayed to the client. Any other error thrown
 * by an adapter is treated as internal and becomes a generic response.
 */
export class InputError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.code = code;
    this.name = 'InputError';
  }
}

/**
 * Shared Fastify error handler: logs and sanitizes 500+ errors to `internal-error`
 * so route-level or encapsulated error handlers never leak internal details.
 */
export function sendSanitizedError(error: unknown, request: FastifyRequest, reply: FastifyReply) {
  const status =
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
      ? error.statusCode
      : 500;
  if (status >= 500) {
    // The client only learns `internal-error`; the original error stays in the log.
    request.log.error(
      {
        err: error,
        method: request.method,
        url: request.url.split('?')[0],
        route: request.routeOptions.url ?? null,
      },
      'request failed',
    );
    return reply.code(status).send(errorBody('internal-error'));
  }
  return reply.send(error);
}
