import { createHmac, timingSafeEqual } from "node:crypto";

function defaultError(status, code) {
  return httpError(status, code, code);
}

export const ACTION_ID_PATTERN = /^[A-Za-z0-9_-]{12,80}$/u;

/** Client retry keys must be bounded and safe to use in logs and database queries. */
export function isValidActionId(value) {
  return typeof value === "string" && ACTION_ID_PATTERN.test(value);
}

export function httpError(status, code, message, details) {
  const error = new Error(message);
  Object.assign(error, { status, code, details });
  return error;
}

/** Convert known and unknown errors into the common JSON API error envelope. */
export function errorPayload(error, fallbackStatus = 500) {
  const known = error && typeof error === "object" ? error : {};
  const status = Number.isInteger(known.status) ? known.status : fallbackStatus;
  const message = error instanceof Error ? error.message : "INTERNAL_ERROR";
  const code = typeof known.code === "string"
    ? known.code
    : status < 500 ? message : "INTERNAL_ERROR";
  return {
    status,
    payload: {
      error: {
        code,
        message: status >= 500 ? "伺服器暫時發生錯誤" : message,
        ...(status < 500 && known.details !== undefined ? { details: known.details } : {}),
      },
    },
  };
}

/** Parse a Cookie header and ignore malformed individual cookie values. */
export function parseCookies(request) {
  const cookies = {};
  for (const pair of (request.headers.cookie ?? "").split(";")) {
    const separator = pair.indexOf("=");
    if (separator < 0) continue;
    const key = pair.slice(0, separator).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(pair.slice(separator + 1).trim());
    } catch {
      // Ignore malformed cookies so one bad client value cannot break a request.
    }
  }
  return cookies;
}

/** Sign a stable identifier with the application's cookie secret. */
export function signedToken(id, secret) {
  const signature = createHmac("sha256", secret).update(id).digest("base64url");
  return `${id}.${signature}`;
}

/** Verify a signed identifier and return the identifier, or null if invalid. */
export function verifySignedToken(token, secret) {
  if (!token) return null;
  const separator = token.lastIndexOf(".");
  if (separator < 1) return null;
  const id = token.slice(0, separator);
  const supplied = Buffer.from(token.slice(separator + 1));
  const expected = Buffer.from(createHmac("sha256", secret).update(id).digest("base64url"));
  return supplied.length === expected.length && timingSafeEqual(supplied, expected) ? id : null;
}

/** Hash an opaque token before storing or looking it up in a database. */
export function hashOpaqueToken(token, secret) {
  return createHmac("sha256", secret).update(token).digest("hex");
}

export function cookieHeader(
  name,
  value,
  { maxAge, clear = false, secure = false, sameSite = "Lax" } = {},
) {
  const pieces = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    `SameSite=${sameSite}`,
  ];
  if (secure) pieces.push("Secure");
  if (clear) pieces.push("Max-Age=0");
  else if (maxAge) pieces.push(`Max-Age=${maxAge}`);
  return pieces.join("; ");
}

export function json(
  response,
  status,
  payload,
  headers = {},
) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    ...headers,
  });
  response.end(body);
}

export async function readJson(
  request,
  { maxBodyBytes = 1_000_000, expectObject = false, errorFactory = defaultError } = {},
) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    total += buffer.length;
    if (total > maxBodyBytes) throw errorFactory(413, "PAYLOAD_TOO_LARGE", "資料量超過限制");
    chunks.push(buffer);
  }
  if (!chunks.length) return {};
  let value;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw errorFactory(400, "INVALID_JSON", "JSON 格式錯誤");
  }
  if (expectObject && (!value || typeof value !== "object" || Array.isArray(value))) {
    throw errorFactory(400, "INVALID_JSON", "JSON 格式錯誤");
  }
  return value;
}

export class RateLimiter {
  #buckets = new Map();

  check(key, max, windowMs) {
    const now = Date.now();
    const bucket = this.#buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.#buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    bucket.count += 1;
    return bucket.count <= max;
  }
}

export function isAllowedRequestOrigin(
  request,
  { publicOrigin = "", nodeEnv = "development" } = {},
) {
  const origin = request.headers.origin;
  if (!origin || (publicOrigin && origin === publicOrigin)) return true;
  const host = request.headers.host;
  if (!host) return false;
  if (nodeEnv === "production") {
    return publicOrigin ? origin === publicOrigin : origin === `https://${host}`;
  }
  const protocol = request.socket?.encrypted ? "https" : "http";
  return origin === `${protocol}://${host}`;
}

export function assertSameOrigin(
  request,
  options = {},
  errorFactory = httpError,
) {
  if (!isAllowedRequestOrigin(request, options)) {
    throw errorFactory(403, "INVALID_ORIGIN", "請求來源不被允許");
  }
}
