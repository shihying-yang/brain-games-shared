// Shared admin password hashing/verification for the Brain Games series.
//
// Format: `scrypt$<salt-hex>$<hash-hex>`
// This matches the format already used in zhuyin-game and one-character-clue.
// zhuyin-hunt previously used a different (base64, no length check) format;
// see the migration note in this repo's README before adopting this module
// in zhuyin-hunt.

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const MIN_PASSWORD_LENGTH = 12;
const DERIVED_KEY_LENGTH = 64;

/**
 * Hash a plaintext password into the shared `scrypt$<hex>$<hex>` format.
 * Throws if the password is shorter than MIN_PASSWORD_LENGTH.
 */
export function hashPassword(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(
      `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`
    );
  }
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, DERIVED_KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Parse a `scrypt$<hex>$<hex>` string into its salt/hash buffers.
 * Returns null if the string is not a valid hash of this format.
 */
export function parseScryptHash(encoded) {
  if (typeof encoded !== "string") return null;
  const [name, saltHex, hashHex] = encoded.split("$");
  if (name !== "scrypt" || !saltHex || !hashHex) return null;
  try {
    const salt = Buffer.from(saltHex, "hex");
    const hash = Buffer.from(hashHex, "hex");
    if (salt.length === 0 || hash.length === 0) return null;
    return { salt, hash };
  } catch {
    return null;
  }
}

/**
 * Verify a plaintext password against a stored `scrypt$<hex>$<hex>` hash.
 * Uses a constant-time comparison to avoid timing side-channels.
 */
export function verifyPassword(password, encoded) {
  const parsed = parseScryptHash(encoded);
  if (!parsed) return false;
  const derived = scryptSync(password, parsed.salt, parsed.hash.length);
  if (derived.length !== parsed.hash.length) return false;
  return timingSafeEqual(derived, parsed.hash);
}
