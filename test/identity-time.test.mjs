import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_NICKNAME_LENGTH,
  normalizeNickname,
  randomRoomCode,
  ROOM_CODE_LENGTH,
  ROOM_CODE_ALPHABET,
} from "../src/identity.mjs";
import {
  assertSameOrigin,
  errorPayload,
  httpError,
  isAllowedRequestOrigin,
} from "../src/http.mjs";
import { localDateKey, localWeekKey, localWeekKeyFromDateKey } from "../src/time.mjs";

test("nickname normalization uses NFC, collapsed whitespace, and a 20-character limit", () => {
  assert.equal(MAX_NICKNAME_LENGTH, 20);
  assert.equal(normalizeNickname("  A\u030A   玩家  "), "Å 玩家");
  assert.throws(
    () => normalizeNickname("123456789012345678901"),
    (error) => error.code === "INVALID_NICKNAME" && error.status === 400,
  );
  assert.throws(
    () => normalizeNickname("玩家\n一"),
    (error) => error.code === "INVALID_NICKNAME" && error.status === 400,
  );
});

test("room codes use the shared unambiguous alphabet", () => {
  assert.equal(ROOM_CODE_LENGTH, 6);
  for (let index = 0; index < 100; index += 1) {
    const code = randomRoomCode();
    assert.match(code, new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`, "u"));
    assert.equal(code.length, ROOM_CODE_LENGTH);
  }
  assert.match(randomRoomCode(4, "AB"), /^[AB]{4}$/u);
});

test("local week keys start on Sunday in the requested timezone", () => {
  assert.equal(localDateKey(new Date("2026-01-11T04:30:00Z"), "America/New_York"), "2026-01-10");
  assert.equal(localWeekKey(new Date("2026-01-10T17:00:00Z"), "America/New_York"), "2026-01-04");
  assert.equal(localWeekKey(new Date("2026-01-11T17:00:00Z"), "America/New_York"), "2026-01-11");
  assert.equal(localWeekKey(new Date("2026-01-12T17:00:00Z"), "America/New_York"), "2026-01-11");
  assert.equal(localWeekKeyFromDateKey("2026-01-10"), "2026-01-04");
});

test("same-origin policy supports local hosts and configured production origin", () => {
  const localRequest = {
    headers: { origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" },
    socket: { encrypted: false },
  };
  assert.equal(isAllowedRequestOrigin(localRequest, { nodeEnv: "development" }), true);
  assert.doesNotThrow(() => assertSameOrigin(localRequest, { nodeEnv: "development" }));

  const crossOrigin = { ...localRequest, headers: { ...localRequest.headers, origin: "https://evil.example" } };
  assert.equal(isAllowedRequestOrigin(crossOrigin, { nodeEnv: "development" }), false);
  assert.throws(
    () => assertSameOrigin(crossOrigin, { nodeEnv: "development" }),
    (error) => error.code === "INVALID_ORIGIN" && error.status === 403,
  );

  const productionRequest = { ...localRequest, headers: { origin: "https://games.example", host: "games.example" }, socket: { encrypted: true } };
  assert.equal(isAllowedRequestOrigin(productionRequest, { nodeEnv: "production", publicOrigin: "https://games.example" }), true);
  assert.equal(isAllowedRequestOrigin(productionRequest, { nodeEnv: "production", publicOrigin: "https://other.example" }), false);
});

test("HTTP errors use the shared response envelope", () => {
  assert.deepEqual(
    errorPayload(httpError(409, "ROOM_BUSY", "房間目前忙碌", { room: "ABC123" })),
    {
      status: 409,
      payload: {
        error: {
          code: "ROOM_BUSY",
          message: "房間目前忙碌",
          details: { room: "ABC123" },
        },
      },
    },
  );
  assert.deepEqual(errorPayload(new Error("INTERNAL")), {
    status: 500,
    payload: { error: { code: "INTERNAL_ERROR", message: "伺服器暫時發生錯誤" } },
  });
});
