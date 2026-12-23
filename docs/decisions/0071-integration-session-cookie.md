# 0071: Session cookies for integration logins

Status: accepted (2026-12-23). Extends [ADR 0018](0018-integration-session-auth.md) and
[ADR 0028](0028-session-auth-client-credentials.md).

## Context

The `sessionAuth` profile reads the session token from the JSON body of a fixed login request, and
ADR 0018 lists cookies as unsupported. Some services deliver the token only in `Set-Cookie`. Frigate
(source reviewed at v0.18.4) is the first one Homora wants to read: `POST /api/login` answers 200
with an empty body and one cookie with `Max-Age`, and its documentation shows the same JWT accepted
as `Authorization: Bearer`. The cookie is named `frigate_token` by default and the name is
configurable. No live instance has been tested through Homora.

## Decision

Where the token comes from and how it is sent become two independent, closed choices of the
host-owned profile. This is not a cookie jar.

1. **`tokenFrom`** replaces `tokenPath`: `{ type: 'body', path }` or `{ type: 'cookie', name }`.
   The name is a fixed string or `{ configKey, fallback }`, read from public connection
   configuration. Either way the host validates it as a bounded cookie name before any request.
2. **`sendAs`** gains `{ type: 'cookie' }`, which sends the token back under the name it was
   captured with. It is therefore valid only with a cookie source. Bearer, the allowed headers and
   the enumerated authorization format work with either source.
3. **Capture** is opt-in in the shared request policy: the caller names one cookie and receives only
   its value and lifetime, only from a 2xx response. Other cookies and response headers stay hidden.
4. **Sending** uses a dedicated request option that the request policy serializes. `cookie` is not
   added to the caller-supplied header allowlist. A request with a session cookie requires HTTPS.
5. **Lifetime** is `Max-Age`, else `Expires`, else the profile default, with the existing 24-hour
   cap and safety margin.
6. The login body is parsed as JSON only when the profile declares a path into it.

The login fails with the existing generic error when the named cookie is missing, repeated, empty,
already expired, too long or holds characters outside the cookie value grammar. `Domain`, `Path`
and `Secure` do not widen or narrow where the token goes: it is sent only to the connection origin,
over HTTPS.

Everything else from ADR 0018 is unchanged: destination authorization, DNS pinning, TLS
verification with the per-connection CA, no redirects, bounded responses, sessions in memory per
connection revision, deduplicated logins and one retry after HTTP 401.

## Risks

| Risk                                          | Mitigation                                                                  |
| --------------------------------------------- | --------------------------------------------------------------------------- |
| A cookie leaks to an adapter, log or response | The value stays inside the transport; errors are fixed strings; tested      |
| Capture widens what other callers can read    | Opt-in by exact name; monitoring, the agent and notifications do not use it |
| Header injection through name or value        | Both are validated against closed grammars before use                       |
| The existing three integrations change        | Only the profile field is renamed; tests assert the same wire format        |

## Verification

Tests cover both token sources with each way of sending, every rejection above,
plain HTTP, renewal after 401, concurrent logins, isolation between connections and the unchanged
requests of Pi-hole, Beszel and Omada.

## Not decided

Several cookies, CSRF tokens, form-encoded login, cookies renewed by later reads and remote logout.
Each needs its own review. Frigate renews only cookie-authenticated requests on its auth endpoint,
so the Frigate profile logs in again instead of extending a Bearer session.

Sources: [Frigate authentication](https://docs.frigate.video/configuration/authentication) and, at
v0.18.4, `frigate/api/auth.py` and `frigate/config/auth.py`.
