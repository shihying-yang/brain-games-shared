import { randomInt } from "node:crypto";
import { httpError } from "./http.mjs";

export const MAX_NICKNAME_LENGTH = 20;
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function normalizeNickname(
  input,
  { maxLength = MAX_NICKNAME_LENGTH, errorFactory = httpError } = {},
) {
  const fail = () => {
    throw errorFactory(400, "INVALID_NICKNAME", `暱稱必須是 1–${maxLength} 個字元`);
  };
  if (typeof input !== "string") fail();
  const normalized = input.normalize("NFC");
  if (/[\u0000-\u001f\u007f]/u.test(normalized)) fail();
  const nickname = normalized.trim().replace(/\s+/gu, " ");
  const length = Array.from(nickname).length;
  if (length < 1 || length > maxLength) fail();
  return nickname;
}

export function randomRoomCode(length = ROOM_CODE_LENGTH, alphabet = ROOM_CODE_ALPHABET) {
  if (!Number.isInteger(length) || length < 1) throw new RangeError("INVALID_ROOM_CODE_LENGTH");
  if (typeof alphabet !== "string" || alphabet.length < 2) throw new RangeError("INVALID_ROOM_CODE_ALPHABET");
  const symbols = Array.from(alphabet);
  return Array.from({ length }, () => symbols[randomInt(symbols.length)]).join("");
}
