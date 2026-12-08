import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./app-config.js";

const base = { DATABASE_URL: "postgresql://localhost/db" };

describe("loadConfig", () => {
  it("defaults to mock integrations in development", () => {
    const config = loadConfig(base);
    expect(config).toMatchObject({ authProvider: "local", studentDataProvider: "mock", signingProvider: "mock" });
  });

  it("refuses mock integrations in production", () => {
    expect(() =>
      loadConfig({ ...base, NODE_ENV: "production", COOKIE_SECURE: "true", VERIFICATION_BASE_URL: "https://certificate.aheu.kz" }),
    ).toThrow(/STUDENT_DATA_PROVIDER=mock.*SIGNING_PROVIDER=mock/);
  });

  it("requires secure cookies and https verification links in production", () => {
    expect(() =>
      loadConfig({
        ...base,
        NODE_ENV: "production",
        STUDENT_DATA_PROVIDER: "platonus",
        SIGNING_PROVIDER: "official",
      }),
    ).toThrow(/COOKIE_SECURE.*https/);
  });

  it("uses API_PORT first, then the platform PORT", () => {
    expect(loadConfig(base).port).toBe(3000);
    expect(loadConfig({ ...base, PORT: "10000" }).port).toBe(10000);
    expect(loadConfig({ ...base, PORT: "10000", API_PORT: "3001" }).port).toBe(3001);
  });

  it("falls back to the Render public URL, but explicit URLs win", () => {
    const onRender = { ...base, RENDER_EXTERNAL_URL: "https://unidocs.onrender.com" };
    expect(loadConfig(onRender)).toMatchObject({
      webBaseUrl: "https://unidocs.onrender.com",
      verificationBaseUrl: "https://unidocs.onrender.com",
    });
    expect(loadConfig({ ...onRender, VERIFICATION_BASE_URL: "https://certificate.aheu.kz" }).verificationBaseUrl).toBe(
      "https://certificate.aheu.kz",
    );
    expect(loadConfig(base).webBaseUrl).toBe("http://localhost:5173");
  });

  it("rejects invalid values", () => {
    expect(() => loadConfig({ ...base, SIGNING_PROVIDER: "fake" })).toThrow(ConfigError);
    expect(() => loadConfig({ ...base, AUTH_PROVIDER: "mock" })).toThrow(ConfigError);
    expect(() => loadConfig({ ...base, VERIFICATION_BASE_URL: "javascript:alert(1)" })).toThrow(ConfigError);
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it("normalizes the verification base URL", () => {
    expect(loadConfig({ ...base, VERIFICATION_BASE_URL: "https://certificate.aheu.kz/" }).verificationBaseUrl).toBe(
      "https://certificate.aheu.kz",
    );
  });
});
