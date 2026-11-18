import { z } from "zod";
import type { EducationStatus, StudentAcademicProfile } from "../student-data.types.js";

/**
 * Validation and mapping of Platonus responses.
 *
 * The format below is the one served by the local simulator (apps/platonus-sim).
 * The official Platonus format is not known yet: when it is, only this file and
 * the paths in platonus-student-data.provider.ts should need to change.
 *
 * Every field is checked. A response that fails any check is rejected as a whole,
 * so incomplete or foreign data can never reach a certificate.
 */

export class PlatonusDataError extends Error {}

const STATUS_BY_CODE: Record<number, EducationStatus> = {
  1: "ACTIVE",
  2: "ACADEMIC_LEAVE",
  3: "GRADUATED",
  4: "EXPELLED",
};

const text = z.string().trim().min(1).max(300);
const localized = z.object({ nameKZ: text, nameRU: text, nameEN: text });
const statusCode = z.number().int().refine((code) => code in STATUS_BY_CODE, "unknown status code");

// Platonus-style date dd.MM.yyyy, converted to ISO yyyy-mm-dd.
const platonusDate = z
  .string()
  .regex(/^\d{2}\.\d{2}\.\d{4}$/, "expected dd.MM.yyyy")
  .transform((value, ctx) => {
    const [day, month, year] = value.split(".");
    const iso = `${year}-${month}-${day}`;
    const parsed = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso) {
      ctx.addIssue({ code: "custom", message: "invalid calendar date" });
      return z.NEVER;
    }
    return iso;
  });

const studentSchema = z
  .object({
    studentID: text,
    lastname: text,
    firstname: text,
    patronymic: text.nullable(),
    faculty: localized,
    specialization: localized.extend({ code: z.string().regex(/^[0-9A-Z]{3,12}$/) }),
    courseNumber: z.number().int().min(1).max(6),
    groupName: text.max(50),
    studyForm: localized,
    status: z.object({ code: statusCode }),
    startDate: platonusDate,
    finishDate: platonusDate.nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.finishDate !== null && value.finishDate <= value.startDate) {
      ctx.addIssue({ code: "custom", path: ["finishDate"], message: "finishDate must be after startDate" });
    }
    if (STATUS_BY_CODE[value.status.code] === "GRADUATED" && value.finishDate === null) {
      ctx.addIssue({ code: "custom", path: ["finishDate"], message: "graduates must have finishDate" });
    }
  });

const statusSchema = z.object({ studentID: text, status: z.object({ code: statusCode }) });

// Lists only the paths and messages of failed checks: never the values, which may be personal data.
function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}

function assertSameStudent(received: string, expected: string): void {
  if (received !== expected) {
    throw new PlatonusDataError("Platonus returned a record for a different student");
  }
}

export function parsePlatonusStudent(raw: unknown, expectedId: string): StudentAcademicProfile {
  const result = studentSchema.safeParse(raw);
  if (!result.success) throw new PlatonusDataError(`Invalid Platonus student record: ${describeIssues(result.error)}`);
  const data = result.data;
  assertSameStudent(data.studentID, expectedId);

  const withCode = (name: string) => `${data.specialization.code} ${name}`;
  return {
    externalStudentId: data.studentID,
    fullName: [data.lastname, data.firstname, data.patronymic].filter(Boolean).join(" "),
    faculty: { kk: data.faculty.nameKZ, ru: data.faculty.nameRU, en: data.faculty.nameEN },
    specialty: {
      kk: withCode(data.specialization.nameKZ),
      ru: withCode(data.specialization.nameRU),
      en: withCode(data.specialization.nameEN),
    },
    course: data.courseNumber,
    group: data.groupName,
    studyForm: { kk: data.studyForm.nameKZ, ru: data.studyForm.nameRU, en: data.studyForm.nameEN },
    educationStatus: STATUS_BY_CODE[data.status.code]!,
    enrollmentDate: data.startDate,
    graduationDate: data.finishDate,
  };
}

export function parsePlatonusStatus(raw: unknown, expectedId: string): EducationStatus {
  const result = statusSchema.safeParse(raw);
  if (!result.success) throw new PlatonusDataError(`Invalid Platonus status record: ${describeIssues(result.error)}`);
  assertSameStudent(result.data.studentID, expectedId);
  return STATUS_BY_CODE[result.data.status.code]!;
}
