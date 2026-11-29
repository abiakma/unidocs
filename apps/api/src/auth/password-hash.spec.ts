import { describe, expect, it } from "vitest";
import { normalizeLoginKey, studentLoginName } from "./login-key.js";
import { dummyPasswordHash, generateDemoPassword, hashPassword, verifyPassword } from "./password-hash.js";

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

describe("generateDemoPassword", () => {
  it("makes 4-character passwords with at least one letter and one digit, without look-alikes", () => {
    const passwords = Array.from({ length: 300 }, () => generateDemoPassword());
    for (const password of passwords) {
      expect(password).toMatch(/^[a-z2-9]{4}$/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[2-9]/);
      expect(password).not.toMatch(/[01ilo]/);
    }
    expect(new Set(passwords).size).toBeGreaterThan(250);
  });
});

describe("login names", () => {
  it("builds Surname_Name from a full name without the patronymic", () => {
    expect(studentLoginName("Сейітова Айгерім Нұрланқызы")).toBe("Сейітова_Айгерім");
    expect(() => studentLoginName("Сейітова")).toThrow();
  });

  it("ignores case, spaces versus underscores and ё/е differences", () => {
    expect(normalizeLoginKey("Сейітова_Айгерім")).toBe("сейітова_айгерім");
    expect(normalizeLoginKey("  СЕЙІТОВА   айгерім ")).toBe("сейітова_айгерім");
    expect(normalizeLoginKey("Admin@Test.Local")).toBe("admin@test.local");
    expect(normalizeLoginKey("Пётр_Иванов")).toBe(normalizeLoginKey("петр иванов"));
  });
});
