import { describe, expect, it } from "vitest";
import { PlatonusDataError, parsePlatonusStatus, parsePlatonusStudent } from "./platonus-response.js";

// FICTIONAL record in the simulator format.
function record(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    studentID: "PL-100001",
    lastname: "Тестова",
    firstname: "Айгерім",
    patronymic: "Нұрланқызы",
    faculty: { id: 1, nameKZ: "Экономика факультеті", nameRU: "Экономический факультет", nameEN: "Faculty of Economics" },
    specialization: { code: "6B04101", nameKZ: "Экономика", nameRU: "Экономика", nameEN: "Economics" },
    courseNumber: 3,
    groupName: "ЭК-23-1",
    studyForm: { id: 1, nameKZ: "күндізгі", nameRU: "очная", nameEN: "full-time" },
    status: { code: 1, nameKZ: "Білім алушы", nameRU: "Обучающийся" },
    startDate: "01.09.2023",
    finishDate: null,
    ...overrides,
  };
}

describe("parsePlatonusStudent", () => {
  it("maps a valid record to the UniDocs profile", () => {
    expect(parsePlatonusStudent(record(), "PL-100001")).toEqual({
      externalStudentId: "PL-100001",
      fullName: "Тестова Айгерім Нұрланқызы",
      faculty: { kk: "Экономика факультеті", ru: "Экономический факультет", en: "Faculty of Economics" },
      specialty: { kk: "6B04101 Экономика", ru: "6B04101 Экономика", en: "6B04101 Economics" },
      course: 3,
      group: "ЭК-23-1",
      studyForm: { kk: "күндізгі", ru: "очная", en: "full-time" },
      educationStatus: "ACTIVE",
      enrollmentDate: "2023-09-01",
      graduationDate: null,
    });
  });

  it("maps every status code and omits a missing patronymic", () => {
    expect(parsePlatonusStudent(record({ status: { code: 2 } }), "PL-100001").educationStatus).toBe("ACADEMIC_LEAVE");
    expect(parsePlatonusStudent(record({ status: { code: 4 } }), "PL-100001").educationStatus).toBe("EXPELLED");
    const graduate = parsePlatonusStudent(record({ status: { code: 3 }, finishDate: "30.06.2027" }), "PL-100001");
    expect(graduate).toMatchObject({ educationStatus: "GRADUATED", graduationDate: "2027-06-30" });
    expect(parsePlatonusStudent(record({ patronymic: null }), "PL-100001").fullName).toBe("Тестова Айгерім");
  });

  it.each([
    ["a missing field", { status: undefined }],
    ["a wrong type", { courseNumber: "three" }],
    ["an out-of-range course", { courseNumber: 9 }],
    ["an unknown status", { status: { code: 99 } }],
    ["an empty name", { lastname: "  " }],
    ["an impossible date", { startDate: "31.02.2023" }],
    ["an ISO date instead of dd.MM.yyyy", { startDate: "2023-09-01" }],
    ["a finish date before the start", { finishDate: "01.06.2020" }],
    ["a graduate without a finish date", { status: { code: 3 } }],
  ])("rejects %s", (_name, overrides) => {
    expect(() => parsePlatonusStudent(record(overrides), "PL-100001")).toThrow(PlatonusDataError);
  });

  it("rejects non-object bodies", () => {
    for (const raw of [null, "text", 42, []]) {
      expect(() => parsePlatonusStudent(raw, "PL-100001")).toThrow(PlatonusDataError);
    }
  });

  it("rejects a record that belongs to another student", () => {
    expect(() => parsePlatonusStudent(record({ studentID: "PL-000000" }), "PL-100001")).toThrow(/different student/);
  });

  it("does not echo field values in the error message", () => {
    try {
      parsePlatonusStudent(record({ lastname: 123 }), "PL-100001");
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).toContain("lastname");
      expect((error as Error).message).not.toContain("Айгерім");
    }
  });
});

describe("parsePlatonusStatus", () => {
  it("maps the status and checks the student id", () => {
    expect(parsePlatonusStatus({ studentID: "PL-1", status: { code: 3 } }, "PL-1")).toBe("GRADUATED");
    expect(() => parsePlatonusStatus({ studentID: "PL-2", status: { code: 1 } }, "PL-1")).toThrow(PlatonusDataError);
    expect(() => parsePlatonusStatus({ studentID: "PL-1", status: { code: 0 } }, "PL-1")).toThrow(PlatonusDataError);
  });
});
