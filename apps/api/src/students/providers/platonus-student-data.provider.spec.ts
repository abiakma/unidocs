import { ServiceUnavailableException } from "@nestjs/common";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadConfig } from "../../config/app-config.js";
import { PlatonusStudentDataProvider } from "./platonus-student-data.provider.js";

const config = loadConfig({
  DATABASE_URL: "postgresql://user:pass@localhost:5432/unused",
  STUDENT_DATA_PROVIDER: "platonus",
  PLATONUS_API_BASE_URL: "http://platonus.test",
  PLATONUS_API_TOKEN: "test-token",
  PLATONUS_API_MAX_RETRIES: "0",
});

const BODY = {
  studentID: "PL-100001",
  lastname: "Тестова",
  firstname: "Айгерім",
  patronymic: null,
  faculty: { nameKZ: "Экономика факультеті", nameRU: "Экономический факультет", nameEN: "Faculty of Economics" },
  specialization: { code: "6B04101", nameKZ: "Экономика", nameRU: "Экономика", nameEN: "Economics" },
  courseNumber: 3,
  groupName: "ЭК-23-1",
  studyForm: { nameKZ: "күндізгі", nameRU: "очная", nameEN: "full-time" },
  status: { code: 1 },
  startDate: "01.09.2023",
  finishDate: null,
};

function respond(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PlatonusStudentDataProvider", () => {
  it("sends a read-only GET with the token and maps the response", async () => {
    const fetchMock = respond(200, BODY);
    const student = await new PlatonusStudentDataProvider(config).getStudentById("PL-100001");

    expect(student).toMatchObject({ externalStudentId: "PL-100001", fullName: "Тестова Айгерім", course: 3 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://platonus.test/api/v1/students/PL-100001");
    expect(init.method).toBe("GET");
    expect(init.headers).toMatchObject({ Authorization: "Bearer test-token" });
  });

  it("returns null for 404 and for ids that are not safe in a URL", async () => {
    const fetchMock = respond(404, { error: "Student not found" });
    const provider = new PlatonusStudentDataProvider(config);
    await expect(provider.getStudentById("PL-999999")).resolves.toBeNull();
    await expect(provider.getStudentById("../admin")).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refuses invalid data instead of loading it", async () => {
    respond(200, { ...BODY, courseNumber: "three" });
    await expect(new PlatonusStudentDataProvider(config).getStudentById("PL-100001")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("refuses data of a different student", async () => {
    respond(200, { ...BODY, studentID: "PL-000000" });
    await expect(new PlatonusStudentDataProvider(config).getStudentById("PL-100001")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("turns an outage into 503", async () => {
    respond(503, { error: "down" });
    await expect(new PlatonusStudentDataProvider(config).getStudentById("PL-100001")).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it("reads the status from the status endpoint", async () => {
    const fetchMock = respond(200, { studentID: "PL-100001", status: { code: 2 } });
    const status = await new PlatonusStudentDataProvider(config).getStudentAcademicStatus("PL-100001");
    expect(status).toMatchObject({ educationStatus: "ACADEMIC_LEAVE", source: "platonus" });
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("http://platonus.test/api/v1/students/PL-100001/status");
  });
});
