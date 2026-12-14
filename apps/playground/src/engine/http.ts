/** Small HTTP response and path-matching helpers for the browser-only Playground transport. */

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

export function errorResponse(
  status: number,
  code: string,
  extra?: Record<string, unknown>,
): Response {
  return jsonResponse({ code, ...extra }, status);
}

export function unsupportedResponse(method: string, pathname: string): Response {
  return errorResponse(501, 'playground-unsupported', {
    message: `Not available in Homora Playground (${method} ${pathname})`,
  });
}

export function parseJsonBody(init?: RequestInit): unknown {
  if (typeof init?.body !== 'string' || init.body.length === 0) return undefined;
  try {
    return JSON.parse(init.body);
  } catch {
    return undefined;
  }
}

export function parsePositiveId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export type RouteContext = {
  method: string;
  pathname: string;
  searchParams: URLSearchParams;
  params: Record<string, string>;
  body: unknown;
};

/**
 * Matches a contract-style path pattern (e.g. `/api/services/:id/uptime`) against a pathname.
 * Returns decoded `:param` values on match, or `null` otherwise.
 */
export function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const patParts = pattern.split('/');
  const pathParts = pathname.split('/');
  if (patParts.length !== pathParts.length) return null;
  const params: Record<string, string> = {};
  for (let index = 0; index < patParts.length; index += 1) {
    const pat = patParts[index]!;
    const seg = pathParts[index]!;
    if (pat.startsWith(':')) {
      if (!seg) return null;
      try {
        params[pat.slice(1)] = decodeURIComponent(seg);
      } catch {
        return null;
      }
    } else if (pat !== seg) {
      return null;
    }
  }
  return params;
}
