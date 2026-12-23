import {
  parsePendingReviews,
  parsePhoneReview,
  type PendingPage,
  type PhoneReview,
} from "@homora/device-contract";
import { readJsonCapped, type Connection } from "./api";

type Failure =
  | "unsupported"
  | "unauthorized"
  | "conflict"
  | "unreachable"
  | "invalid-answer"
  | "rate-limited";
export type ReviewAnswer<T> =
  { ok: true; value: T } | { ok: false; failure: Failure; revoked?: true };
type Request = typeof fetch;
const idPattern = /^[a-f0-9]{32}$/;
const base = "/api/phone-review";

/** Expo's native fetch disables redirects before sending a bearer token to a new location. */
async function request<T>(
  connection: Connection,
  path: string,
  parse: (value: unknown) => T | null,
  options: {
    token?: string;
    body?: object;
    method?: "DELETE";
    request?: Request;
    capability?: boolean;
  } = {},
): Promise<ReviewAnswer<T>> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 10_000);
  try {
    const transport = options.request ?? (await import("expo/fetch")).fetch;
    const response = await transport(`${connection.url}${path}`, {
      method: options.method ?? (options.body ? "POST" : "GET"),
      headers: {
        Accept: "application/json",
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      redirect: "error",
      signal: abort.signal,
    });
    if (response.redirected || response.type === "opaqueredirect")
      return { ok: false, failure: "unreachable" };
    if (
      options.capability &&
      (response.status === 401 || response.status === 404)
    )
      return { ok: false, failure: "unsupported" };
    if (response.status === 401) {
      const answer = await readJsonCapped(response).catch(() => null);
      return isObject(answer) && answer.code === "auth-required"
        ? { ok: false, failure: "unauthorized", revoked: true }
        : { ok: false, failure: "unauthorized" };
    }
    if (response.status === 409) return { ok: false, failure: "conflict" };
    if (response.status === 429) return { ok: false, failure: "rate-limited" };
    if (!response.ok) return { ok: false, failure: "unreachable" };
    const value = parse(
      response.status === 204
        ? null
        : await readJsonCapped(response).catch(() => null),
    );
    return value === null
      ? { ok: false, failure: "invalid-answer" }
      : { ok: true, value };
  } catch {
    return { ok: false, failure: "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const ok = (value: unknown) =>
  isObject(value) && value.ok === true ? true : null;
export const reviewCapability = (connection: Connection, transport?: Request) =>
  request(
    connection,
    `${base}/capabilities`,
    (value) => (isObject(value) && value.version === 1 ? true : null),
    { request: transport, capability: true },
  );
export const bindReview = (
  connection: Connection,
  token: string,
  transport?: Request,
) =>
  request(connection, `${base}/bind`, ok, {
    token,
    body: { readToken: connection.token },
    request: transport,
  });
export const revokeReview = (
  connection: Connection,
  token: string,
  transport?: Request,
) =>
  request(
    connection,
    `${base}/credential`,
    (value) => (value === null ? true : null),
    { token, method: "DELETE", request: transport },
  );
export const listReviews = (
  connection: Connection,
  token: string,
  after?: string,
  transport?: Request,
): Promise<ReviewAnswer<PendingPage>> => {
  if (after && !idPattern.test(after))
    return Promise.resolve({ ok: false, failure: "invalid-answer" });
  return request(
    connection,
    `${base}/proposals${after ? `?after=${after}` : ""}`,
    parsePendingReviews,
    { token, request: transport },
  );
};
export const getReview = (
  connection: Connection,
  token: string,
  id: string,
  transport?: Request,
): Promise<ReviewAnswer<PhoneReview>> => {
  if (!idPattern.test(id))
    return Promise.resolve({ ok: false, failure: "invalid-answer" });
  return request(connection, `${base}/proposals/${id}`, parsePhoneReview, {
    token,
    request: transport,
  });
};
export const getReviewState = (
  connection: Connection,
  token: string,
  id: string,
  transport?: Request,
): Promise<ReviewAnswer<"pending" | "stale" | "unknown">> => {
  if (!idPattern.test(id))
    return Promise.resolve({ ok: false, failure: "invalid-answer" });
  return request(
    connection,
    `${base}/proposals/${id}/state`,
    (value) =>
      isObject(value) &&
      (value.state === "pending" ||
        value.state === "stale" ||
        value.state === "unknown")
        ? value.state
        : null,
    { token, request: transport },
  );
};
export const decideReview = (
  connection: Connection,
  token: string,
  id: string,
  version: string,
  approve: boolean,
  transport?: Request,
): Promise<ReviewAnswer<"approved" | "rejected">> => {
  if (!idPattern.test(id) || !/^[a-f0-9]{64}$/.test(version))
    return Promise.resolve({ ok: false, failure: "invalid-answer" });
  return request(
    connection,
    `${base}/proposals/${id}/decision`,
    (value) =>
      isObject(value) &&
      (value.state === "approved" || value.state === "rejected")
        ? value.state
        : null,
    { token, body: { version, approve }, request: transport },
  );
};
