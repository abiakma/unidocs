import { describe, expect, it } from "vitest";
import { PlatonusSsoProvider } from "./platonus-sso.provider.js";

describe("PlatonusSsoProvider", () => {
  it("stays disabled without official configuration", () => {
    const provider = new PlatonusSsoProvider({
      ssoIssuerUrl: null,
      ssoClientId: null,
      ssoClientSecret: null,
      ssoRedirectUri: null,
      apiBaseUrl: null,
      apiToken: null,
      apiTimeoutMs: 1000,
      apiMaxRetries: 0,
      apiMaxConcurrency: 5,
    });
    expect(() => provider.buildAuthorizationUrl("state")).toThrow(/not configured/);
  });
});
