import { Inject, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { APP_CONFIG, type AppConfig } from "../../config/app-config.js";
import type {
  StudentAcademicProfile,
  StudentAcademicStatus,
  StudentDataProvider,
  StudentIdentity,
} from "../student-data.types.js";
import { ConcurrencyLimiter } from "./concurrency-limiter.js";
import { getJsonWithRetry, UpstreamHttpError } from "./http-client.js";
import { PlatonusDataError, parsePlatonusStatus, parsePlatonusStudent } from "./platonus-response.js";

// Ids are put into a URL path: accept only a conservative character set.
const STUDENT_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Read-only adapter for the Platonus student API.
 *
 * Locally it talks to the simulator (apps/platonus-sim), whose format is invented.
 * For the real Platonus, adjust the two paths below and platonus-response.ts
 * to the official documentation. See docs/platonus-integration.md.
 *
 * Safety: GET only, timeout and limited retries (http-client.ts), at most
 * PLATONUS_API_MAX_CONCURRENCY parallel requests, every response validated,
 * and no fallback to stale data when Platonus is unavailable.
 */
@Injectable()
export class PlatonusStudentDataProvider implements StudentDataProvider {
  readonly source = "platonus" as const;
  private readonly logger = new Logger(PlatonusStudentDataProvider.name);
  private readonly limiter: ConcurrencyLimiter;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.limiter = new ConcurrencyLimiter(config.platonus.apiMaxConcurrency);
  }

  async getStudentById(externalStudentId: string): Promise<StudentAcademicProfile | null> {
    if (!STUDENT_ID.test(externalStudentId)) return null;
    const raw = await this.get(`/api/v1/students/${encodeURIComponent(externalStudentId)}`);
    if (raw === null) return null;
    return this.parse(() => parsePlatonusStudent(raw, externalStudentId));
  }

  async getCurrentStudent(identity: StudentIdentity): Promise<StudentAcademicProfile> {
    const student = await this.getStudentById(identity.externalStudentId);
    if (!student) throw new ServiceUnavailableException("Student record is not available in Platonus");
    return student;
  }

  async getStudentAcademicStatus(externalStudentId: string): Promise<StudentAcademicStatus | null> {
    if (!STUDENT_ID.test(externalStudentId)) return null;
    const raw = await this.get(`/api/v1/students/${encodeURIComponent(externalStudentId)}/status`);
    if (raw === null) return null;
    return {
      externalStudentId,
      educationStatus: this.parse(() => parsePlatonusStatus(raw, externalStudentId)),
      checkedAt: new Date().toISOString(),
      source: this.source,
    };
  }

  private parse<T>(parser: () => T): T {
    try {
      return parser();
    } catch (error) {
      if (!(error instanceof PlatonusDataError)) throw error;
      this.logger.error(error.message);
      throw new ServiceUnavailableException("Platonus returned data that failed validation. Please try again later.");
    }
  }

  private assertConfigured(): { baseUrl: string; token: string } {
    const { apiBaseUrl, apiToken } = this.config.platonus;
    if (!apiBaseUrl || !apiToken) {
      throw new ServiceUnavailableException("Platonus student API is not configured (PLATONUS_API_BASE_URL, PLATONUS_API_TOKEN).");
    }
    return { baseUrl: apiBaseUrl, token: apiToken };
  }

  // Returns the parsed JSON body, or null when Platonus answers 404.
  private async get(path: string): Promise<unknown> {
    const { baseUrl, token } = this.assertConfigured();

    try {
      return await this.limiter.run(() =>
        getJsonWithRetry(`${baseUrl}${path}`, {
          timeoutMs: this.config.platonus.apiTimeoutMs,
          maxRetries: this.config.platonus.apiMaxRetries,
          headers: { Authorization: `Bearer ${token}` },
        }),
      );
    } catch (error) {
      if (error instanceof UpstreamHttpError && error.status === 404) return null;
      this.logger.warn(`Platonus request failed: ${error instanceof Error ? error.message : "unknown error"}`);
      // Never fall back to stale data: issuing must stop while Platonus is unavailable.
      throw new ServiceUnavailableException("Platonus is temporarily unavailable. Please try again later.");
    }
  }
}
