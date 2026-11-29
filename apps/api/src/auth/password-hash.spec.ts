import { describe, expect, it } from "vitest";
import { normalizeLoginKey } from "./login-key.js";
import { dummyPasswordHash, hashPassword, verifyPassword } from "./password-hash.js";

describe("password hashing", () => {
  it("never stores the password and verifies only the right one", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash).toMatch(/^scrypt\$32768\$8\$1\$[\w-]+\$[\w-]+$/);
    expect(hash).not.toContain("correct horse battery");
    await expect(verifyPassword("correct horse battery", hash)).resolves.toBe(true);
    await expect(verifyPassword("correct horse batterY", hash)).resolves.toBe(false);
  });

  it("uses a random salt, so equal passwords get different hashes", async () => {
    expect(await hashPassword("same-password")).not.toBe(await hashPassword("same-password"));
  });

  it("rejects malformed stored values instead of throwing", async () => {
    await expect(verifyPassword("anything", "")).resolves.toBe(false);
    await expect(verifyPassword("anything", "md5$abc")).resolves.toBe(false);
    await expect(verifyPassword("anything", "scrypt$x$8$1$salt$key")).resolves.toBe(false);
  });

  it("provides a dummy hash that matches no real password", async () => {
    await expect(verifyPassword("", await dummyPasswordHash())).resolves.toBe(false);
  });
});

describe("normalizeLoginKey", () => {
  it("ignores case, extra spaces and ё/е differences", () => {
    expect(normalizeLoginKey("  СЕЙІТОВА  Айгерім\tНұрланқызы ")).toBe("сейітова айгерім нұрланқызы");
    expect(normalizeLoginKey("Admin@Test.Local")).toBe("admin@test.local");
    expect(normalizeLoginKey("Пётр")).toBe(normalizeLoginKey("петр"));
  });
});
