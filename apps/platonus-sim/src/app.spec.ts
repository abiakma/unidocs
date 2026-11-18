import type { AddressInfo } from "node:net";
import type http from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { createSimServer, type SimServerOptions } from "./app.js";
import type { FaultSettings } from "./config.js";
import type { StudentRecord } from "./repository.js";

const TOKEN = "test-token-0123456789abcdef";
const NO_FAULTS: FaultSettings = { latencyMs: 0, errorRate: 0, malformedRate: 0, rateLimitPerMinute: 0 };

const RECORD: StudentRecord = {
  studentId: "PL-100001",
  lastName: "Тестова",
  firstName: "Айгерім",
  patronymic: "Нұрланқызы",
  faculty: { id: 1, kz: "Экономика факультеті", ru: "Экономический факультет", en: "Faculty of Economics" },
  specialty: { code: "6B04101", kz: "Экономика", ru: "Экономика", en: "Economics" },
  courseNumber: 3,
  groupName: "ЭК-23-1",
  studyForm: { id: 1, kz: "күндізгі", ru: "очная", en: "full-time" },
  status: { code: 1, kz: "Білім алушы", ru: "Обучающийся" },
  enrollmentDate: "2023-09-01",
  graduationDate: null,
};

let server: http.Server | null = null;

async function start(overrides: Partial<SimServerOptions> = {}): Promise<string> {
  server = createSimServer({
    token: TOKEN,
    faults: NO_FAULTS,
    repository: { findById: async (id) => (id === RECORD.studentId ? RECORD : null) },
    log: () => undefined,
    sleep: async () => undefined,
    ...overrides,
  });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const auth = { Authorization: `Bearer ${TOKEN}` };

afterEach(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = null;
});

describe("Platonus simulator", () => {
  it("returns a student profile in the Platonus-style format", async () => {
    const base = await start();
    const response = await fetch(`${base}/api/v1/students/PL-100001`, { headers: auth });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      studentID: "PL-100001",
      lastname: "Тестова",
      courseNumber: 3,
      status: { code: 1 },
      startDate: "01.09.2023",
      finishDate: null,
    });
  });

  it("returns only the status on the status endpoint", async () => {
    const base = await start();
    const body = await (await fetch(`${base}/api/v1/students/PL-100001/status`, { headers: auth })).json();
    expect(body).toEqual({ studentID: "PL-100001", status: { code: 1, nameKZ: "Білім алушы", nameRU: "Обучающийся" } });
  });

  it("requires a valid token", async () => {
    const base = await start();
    expect((await fetch(`${base}/api/v1/students/PL-100001`)).status).toBe(401);
    expect((await fetch(`${base}/api/v1/students/PL-100001`, { headers: { Authorization: "Bearer wrong" } })).status).toBe(401);
  });

  it("is read-only", async () => {
    const base = await start();
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      expect((await fetch(`${base}/api/v1/students/PL-100001`, { method, headers: auth })).status).toBe(405);
    }
  });

  it("answers 404 for an unknown student", async () => {
    const base = await start();
    expect((await fetch(`${base}/api/v1/students/PL-999999`, { headers: auth })).status).toBe(404);
  });

  it("simulates outages", async () => {
    const base = await start({ faults: { ...NO_FAULTS, errorRate: 1 } });
    expect((await fetch(`${base}/api/v1/students/PL-100001`, { headers: auth })).status).toBe(503);
  });

  it("enforces the rate limit with Retry-After", async () => {
    const base = await start({ faults: { ...NO_FAULTS, rateLimitPerMinute: 2 }, now: () => 1_000 });
    await fetch(`${base}/api/v1/students/PL-100001`, { headers: auth });
    await fetch(`${base}/api/v1/students/PL-100001`, { headers: auth });
    const limited = await fetch(`${base}/api/v1/students/PL-100001`, { headers: auth });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
  });

  it("can return a response belonging to a different student", async () => {
    // random() calls: outage check (0 < 0 is false), malformed check (0 < 1), corruption mode (0.9 * 4 -> 3)
    const values = [0, 0, 0.9];
    const base = await start({ faults: { ...NO_FAULTS, malformedRate: 1 }, random: () => values.shift() ?? 0 });
    const body = (await (await fetch(`${base}/api/v1/students/PL-100001`, { headers: auth })).json()) as { studentID: string };
    expect(body.studentID).toBe("PL-000000");
  });
});
