import { randomBytes, randomInt, scrypt, type ScryptOptions, timingSafeEqual } from "node:crypto";

// Passwords are stored only as scrypt hashes: "scrypt$N$r$p$salt$hash" (salt and hash in base64url).
// scrypt is built into Node.js and is memory-hard, which makes offline guessing expensive.

const PREFIX = "scrypt";
const COST = 32768; // N = 2^15
const BLOCK_SIZE = 8; // r
const PARALLELISM = 1; // p
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

function deriveKey(password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // maxmem must exceed 128 * N * r bytes.
    scrypt(password.normalize("NFC"), salt, KEY_LENGTH, { ...options, maxmem: 128 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(password, salt, { N: COST, r: BLOCK_SIZE, p: PARALLELISM });
  return [PREFIX, COST, BLOCK_SIZE, PARALLELISM, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PREFIX) return false;
  const [, cost, blockSize, parallelism, saltText, keyText] = parts;
  const N = Number(cost);
  const r = Number(blockSize);
  const p = Number(parallelism);
  if (![N, r, p].every((value) => Number.isInteger(value) && value > 0)) return false;

  const expected = Buffer.from(keyText ?? "", "base64url");
  if (expected.length !== KEY_LENGTH) return false;
  const actual = await deriveKey(password, Buffer.from(saltText ?? "", "base64url"), { N, r, p });
  return timingSafeEqual(actual, expected);
}

// Compared against when the login does not exist, so a wrong login takes as long as a wrong password.
let dummyHash: Promise<string> | null = null;
export function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(16).toString("base64url"));
  return dummyHash;
}

// Short random demo passwords: 4 characters with at least one letter and one digit.
// Look-alike characters (0/o, 1/l/i) are left out so they are easy to read and type.
const DEMO_LETTERS = "abcdefghjkmnpqrstuvwxyz";
const DEMO_DIGITS = "23456789";
export const DEMO_PASSWORD_LENGTH = 4;

export function generateDemoPassword(): string {
  const all = DEMO_LETTERS + DEMO_DIGITS;
  const chars = [
    DEMO_LETTERS[randomInt(DEMO_LETTERS.length)],
    DEMO_DIGITS[randomInt(DEMO_DIGITS.length)],
    ...Array.from({ length: DEMO_PASSWORD_LENGTH - 2 }, () => all[randomInt(all.length)]),
  ] as string[];
  // Fisher–Yates shuffle so the letter and the digit can be anywhere.
  for (let index = chars.length - 1; index > 0; index--) {
    const swap = randomInt(index + 1);
    [chars[index], chars[swap]] = [chars[swap] as string, chars[index] as string];
  }
  return chars.join("");
}
