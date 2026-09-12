import assert from "node:assert/strict";
import test from "node:test";
import { Readable } from "node:stream";
import {
  cookieHeader,
  hashOpaqueToken,
  isValidActionId,
  parseCookies,
  RateLimiter,
  readJson,
  signedToken,
  verifySignedToken,
} from "../src/http.mjs";

const secret = "test-cookie-secret";

test("cookie parsing decodes values and ignores malformed values", () => {
  const request = { headers: { cookie: "player_session=abc; nickname=hello%20world; bad=%E0%A4%A" } };
  assert.deepEqual(parseCookies(request), { player_session: "abc", nickname: "hello world" });
});

test("signed token verification rejects tampering", () => {
  const token = signedToken("player-1", secret);
  assert.equal(verifySignedToken(token, secret), "player-1");
  assert.equal(verifySignedToken(token + "x", secret), null);
  assert.equal(verifySignedToken(signedToken("player-1", "another-secret"), secret), null);
  assert.equal(hashOpaqueToken("opaque", secret), hashOpaqueToken("opaque", secret));
});

test("cookie header supports secure, strict, and clearing options", () => {
  assert.equal(
    cookieHeader("session", "a b", { maxAge: 60, secure: true, sameSite: "Strict" }),
    "session=a%20b; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=60",
  );
  assert.match(cookieHeader("session", "", { clear: true }), /Max-Age=0/u);
});

test("readJson enforces size and object constraints", async () => {
  assert.deepEqual(
    await readJson(Readable.from([Buffer.from('{"ok":true}')])),
    { ok: true },
  );
  await assert.rejects(
    readJson(Readable.from([Buffer.from("[]")]), { expectObject: true }),
    (error) => error.code === "INVALID_JSON" && error.status === 400,
  );
  await assert.rejects(
    readJson(Readable.from([Buffer.from("1234")]), { maxBodyBytes: 3 }),
    (error) => error.code === "PAYLOAD_TOO_LARGE" && error.status === 413,
  );
});

test("rate limiter resets after a window", () => {
  const limiter = new RateLimiter();
  assert.equal(limiter.check("ip", 2, 60_000), true);
  assert.equal(limiter.check("ip", 2, 60_000), true);
  assert.equal(limiter.check("ip", 2, 60_000), false);
});

test("action ids use the shared bounded safe format", () => {
  assert.equal(isValidActionId("action-id-000001"), true);
  assert.equal(isValidActionId("short"), false);
  assert.equal(isValidActionId("action id with spaces"), false);
  assert.equal(isValidActionId("a".repeat(81)), false);
});
