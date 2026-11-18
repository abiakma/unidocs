import { createHash, timingSafeEqual } from "node:crypto";
import http from "node:http";
import type { FaultSettings } from "./config.js";
import type { StudentRecord, StudentRepository } from "./repository.js";

/**
 * Simulated Platonus student API. The response format is INVENTED for local testing:
 * the official Platonus API format is not known yet.
 *
 *   GET /api/v1/students/{studentID}          full academic profile
 *   GET /api/v1/students/{studentID}/status   education status only
 *   GET /health                               liveness (no token)
 *
 * Read-only: any other method gets 405. A Bearer token is required.
 */

export interface SimServerOptions {
  token: string;
  faults: FaultSettings;
  repository: StudentRepository;
  random?: () => number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  log?: (line: string) => void;
}

const STUDENT_PATH = /^\/api\/v1\/students\/([^/]+)(\/status)?$/;

// Platonus-style dates: dd.MM.yyyy
function toPlatonusDate(iso: string | null): string | null {
  if (!iso) return null;
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}

export function toPlatonusStudent(record: StudentRecord): Record<string, unknown> {
  return {
    studentID: record.studentId,
    lastname: record.lastName,
    firstname: record.firstName,
    patronymic: record.patronymic,
    faculty: { id: record.faculty.id, nameKZ: record.faculty.kz, nameRU: record.faculty.ru, nameEN: record.faculty.en },
    specialization: {
      code: record.specialty.code,
      nameKZ: record.specialty.kz,
      nameRU: record.specialty.ru,
      nameEN: record.specialty.en,
    },
    courseNumber: record.courseNumber,
    groupName: record.groupName,
    studyForm: { id: record.studyForm.id, nameKZ: record.studyForm.kz, nameRU: record.studyForm.ru, nameEN: record.studyForm.en },
    status: { code: record.status.code, nameKZ: record.status.kz, nameRU: record.status.ru },
    startDate: toPlatonusDate(record.enrollmentDate),
    finishDate: toPlatonusDate(record.graduationDate),
  };
}

export function toPlatonusStatus(record: StudentRecord): Record<string, unknown> {
  return {
    studentID: record.studentId,
    status: { code: record.status.code, nameKZ: record.status.kz, nameRU: record.status.ru },
  };
}

// Breaks a valid body in one of several realistic ways, to test the client's validation.
function corrupt(body: Record<string, unknown>, random: () => number): string {
  const broken = structuredClone(body);
  switch (Math.floor(random() * 4)) {
    case 0:
      return JSON.stringify(broken).slice(0, 40); // truncated JSON
    case 1:
      delete broken.status; // missing required field
      return JSON.stringify(broken);
    case 2:
      if ("courseNumber" in broken) broken.courseNumber = "three";
      else broken.status = { code: 99 }; // wrong type / unknown value
      return JSON.stringify(broken);
    default:
      broken.studentID = "PL-000000"; // data of a different student
      return JSON.stringify(broken);
  }
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function createSimServer(options: SimServerOptions): http.Server {
  const random = options.random ?? Math.random;
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const log = options.log ?? ((line: string) => console.log(line));
  const expectedToken = digest(options.token);
  const window = { startedAt: now(), count: 0 };

  function send(res: http.ServerResponse, status: number, body: string | Record<string, unknown>, headers: Record<string, string> = {}): void {
    const text = typeof body === "string" ? body : JSON.stringify(body);
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
    res.end(text);
  }

  async function handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<number> {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;

    if (req.method !== "GET" && req.method !== "HEAD") {
      send(res, 405, { error: "Method not allowed: this API is read-only" }, { Allow: "GET" });
      return 405;
    }
    if (path === "/health") {
      send(res, 200, { status: "ok", simulator: true });
      return 200;
    }

    const match = STUDENT_PATH.exec(path);
    if (!match) {
      send(res, 404, { error: "Not found" });
      return 404;
    }

    const header = req.headers.authorization ?? "";
    const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!presented || !timingSafeEqual(digest(presented), expectedToken)) {
      send(res, 401, { error: "Invalid or missing token" }, { "WWW-Authenticate": "Bearer" });
      return 401;
    }

    const { faults } = options;
    if (faults.rateLimitPerMinute > 0) {
      if (now() - window.startedAt >= 60_000) {
        window.startedAt = now();
        window.count = 0;
      }
      window.count++;
      if (window.count > faults.rateLimitPerMinute) {
        const retryAfter = Math.ceil((60_000 - (now() - window.startedAt)) / 1000);
        send(res, 429, { error: "Too many requests" }, { "Retry-After": String(Math.max(retryAfter, 1)) });
        return 429;
      }
    }

    if (faults.latencyMs > 0) await sleep(faults.latencyMs);
    if (random() < faults.errorRate) {
      send(res, 503, { error: "Service temporarily unavailable (simulated)" });
      return 503;
    }

    let studentId: string;
    try {
      studentId = decodeURIComponent(match[1]!);
    } catch {
      send(res, 400, { error: "Malformed student id" });
      return 400;
    }
    const record = await options.repository.findById(studentId);
    if (!record) {
      send(res, 404, { error: "Student not found" });
      return 404;
    }

    const body = match[2] ? toPlatonusStatus(record) : toPlatonusStudent(record);
    send(res, 200, random() < faults.malformedRate ? corrupt(body, random) : body);
    return 200;
  }

  return http.createServer((req, res) => {
    const started = now();
    handle(req, res)
      .then((status) => log(`${req.method} ${req.url} -> ${status} (${now() - started} ms)`))
      .catch((error: unknown) => {
        log(`${req.method} ${req.url} -> 500: ${error instanceof Error ? error.message : String(error)}`);
        if (!res.headersSent) send(res, 500, { error: "Internal error" });
        else res.end();
      });
  });
}
