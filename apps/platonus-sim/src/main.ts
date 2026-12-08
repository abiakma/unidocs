import "dotenv/config";
import pg from "pg";
import { createSimServer } from "./app.js";
import { loadSimConfig } from "./config.js";
import { PgStudentRepository } from "./repository.js";

const config = loadSimConfig();
const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 5, connectionTimeoutMillis: 3000 });
const server = createSimServer({ token: config.token, faults: config.faults, repository: new PgStudentRepository(pool) });

// Localhost by default: this is a development tool, not a public service.
// In Docker it listens on the private Compose network and is never published to the host.
server.listen(config.port, config.host, () => {
  const { faults } = config;
  console.log(`Platonus SIMULATOR (fictional data) listening on http://localhost:${config.port}`);
  console.log(
    `Faults: latency=${faults.latencyMs}ms error=${faults.errorRate} malformed=${faults.malformedRate} rateLimit=${faults.rateLimitPerMinute || "off"}/min`,
  );
});

function shutdown(): void {
  server.close(() => void pool.end());
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
