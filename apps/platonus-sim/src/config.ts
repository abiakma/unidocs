export interface FaultSettings {
  latencyMs: number;
  errorRate: number;
  malformedRate: number;
  rateLimitPerMinute: number; // 0 = unlimited
}

export interface SimConfig {
  host: string;
  port: number;
  databaseUrl: string;
  token: string;
  faults: FaultSettings;
}

type Env = Record<string, string | undefined>;

function number(env: Env, name: string, fallback: number, min: number, max: number): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}`);
  }
  return value;
}

export function loadSimConfig(env: Env = process.env): SimConfig {
  const databaseUrl = env.PLATONUS_SIM_DATABASE_URL?.trim();
  const token = env.PLATONUS_SIM_TOKEN?.trim();
  if (!databaseUrl) throw new Error("Set PLATONUS_SIM_DATABASE_URL in apps/platonus-sim/.env");
  if (!token || token.length < 24 || token.startsWith("change-me")) {
    throw new Error("Set PLATONUS_SIM_TOKEN to a random value of at least 24 characters");
  }

  return {
    // 127.0.0.1 locally; 0.0.0.0 inside a container, where the Docker network keeps it private.
    host: env.PLATONUS_SIM_HOST?.trim() || "127.0.0.1",
    port: number(env, "PLATONUS_SIM_PORT", 4000, 1, 65535),
    databaseUrl,
    token,
    faults: {
      latencyMs: number(env, "PLATONUS_SIM_LATENCY_MS", 0, 0, 60000),
      errorRate: number(env, "PLATONUS_SIM_ERROR_RATE", 0, 0, 1),
      malformedRate: number(env, "PLATONUS_SIM_MALFORMED_RATE", 0, 0, 1),
      rateLimitPerMinute: number(env, "PLATONUS_SIM_RATE_LIMIT_PER_MINUTE", 300, 0, 100000),
    },
  };
}
