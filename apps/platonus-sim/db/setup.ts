// Creates the simulator database (if missing), recreates its tables and loads FICTIONAL students.
// Usage: npm run sim:db:setup
import "dotenv/config";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { FACULTIES, FIXED_STUDENTS, generateStudents, SPECIALTIES, STATUSES, STUDY_FORMS } from "./seed-data.js";

const GENERATED_STUDENTS = 72;

async function main(): Promise<void> {
  const rawUrl = process.env.PLATONUS_SIM_DATABASE_URL;
  if (!rawUrl) throw new Error("Set PLATONUS_SIM_DATABASE_URL in apps/platonus-sim/.env");

  const dbUrl = new URL(rawUrl);
  const dbName = dbUrl.pathname.replace(/^\//, "");
  // This script drops tables: refuse to run against anything that is not clearly a simulator database.
  if (!/^[a-z0-9_]*sim[a-z0-9_]*$/.test(dbName)) {
    throw new Error(`Refusing to set up "${dbName}": the simulator database name must contain "sim"`);
  }

  const adminUrl = new URL(rawUrl);
  adminUrl.pathname = "/postgres";
  const admin = new pg.Client({ connectionString: adminUrl.toString(), connectionTimeoutMillis: 5000 });
  await admin.connect();
  try {
    const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
    if (exists.rowCount === 0) {
      await admin.query(`CREATE DATABASE ${dbName}`);
      console.log(`Created database ${dbName}`);
    }
  } finally {
    await admin.end();
  }

  const client = new pg.Client({ connectionString: rawUrl, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));

    for (const f of FACULTIES) {
      await client.query("INSERT INTO faculties (id, name_kz, name_ru, name_en) VALUES ($1, $2, $3, $4)", [f.id, f.kz, f.ru, f.en]);
    }
    for (const s of SPECIALTIES) {
      await client.query(
        "INSERT INTO specialties (id, faculty_id, code, name_kz, name_ru, name_en) VALUES ($1, $2, $3, $4, $5, $6)",
        [s.id, s.facultyId, s.code, s.kz, s.ru, s.en],
      );
    }
    for (const f of STUDY_FORMS) {
      await client.query("INSERT INTO study_forms (id, name_kz, name_ru, name_en) VALUES ($1, $2, $3, $4)", [f.id, f.kz, f.ru, f.en]);
    }
    for (const s of STATUSES) {
      await client.query("INSERT INTO student_statuses (code, name_kz, name_ru) VALUES ($1, $2, $3)", [s.code, s.kz, s.ru]);
    }

    const students = [...FIXED_STUDENTS, ...generateStudents(GENERATED_STUDENTS)];
    const groupIds = new Map<string, number>();

    for (const student of students) {
      let groupId = groupIds.get(student.group);
      if (groupId === undefined) {
        const [prefix, year] = student.group.split("-");
        const specialty = SPECIALTIES.find((item) => item.prefix === prefix);
        if (!specialty || !year) throw new Error(`Unknown group format: ${student.group}`);
        const inserted = await client.query<{ id: number }>(
          "INSERT INTO study_groups (specialty_id, name, admission_year) VALUES ($1, $2, $3) RETURNING id",
          [specialty.id, student.group, 2000 + Number(year)],
        );
        groupId = inserted.rows[0]!.id;
        groupIds.set(student.group, groupId);
      }

      await client.query(
        `INSERT INTO students (student_id, last_name, first_name, patronymic, group_id, course_number,
                               study_form_id, status_code, enrollment_date, graduation_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          student.studentId, student.lastName, student.firstName, student.patronymic, groupId, student.course,
          student.studyFormId, student.statusCode, student.enrollmentDate, student.graduationDate,
        ],
      );
    }

    await client.query("COMMIT");
    console.log(`Loaded ${students.length} fictional students into ${dbName} (${groupIds.size} groups).`);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
