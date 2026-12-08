import type pg from "pg";

export interface StudentRecord {
  studentId: string;
  lastName: string;
  firstName: string;
  patronymic: string | null;
  faculty: { id: number; kz: string; ru: string; en: string };
  specialty: { code: string; kz: string; ru: string; en: string };
  courseNumber: number;
  groupName: string;
  studyForm: { id: number; kz: string; ru: string; en: string };
  status: { code: number; kz: string; ru: string };
  enrollmentDate: string; // ISO yyyy-mm-dd
  graduationDate: string | null;
}

export interface StudentRepository {
  findById(studentId: string): Promise<StudentRecord | null>;
}

interface Row {
  student_id: string;
  last_name: string;
  first_name: string;
  patronymic: string | null;
  course_number: number;
  enrollment_date: string;
  graduation_date: string | null;
  group_name: string;
  faculty_id: number;
  faculty_kz: string;
  faculty_ru: string;
  faculty_en: string;
  specialty_code: string;
  specialty_kz: string;
  specialty_ru: string;
  specialty_en: string;
  form_id: number;
  form_kz: string;
  form_ru: string;
  form_en: string;
  status_code: number;
  status_kz: string;
  status_ru: string;
}

// Read-only access: the simulator never modifies student data at runtime.
export class PgStudentRepository implements StudentRepository {
  constructor(private readonly pool: pg.Pool) {}

  async findById(studentId: string): Promise<StudentRecord | null> {
    const result = await this.pool.query<Row>(
      `SELECT s.student_id, s.last_name, s.first_name, s.patronymic, s.course_number,
              to_char(s.enrollment_date, 'YYYY-MM-DD') AS enrollment_date,
              to_char(s.graduation_date, 'YYYY-MM-DD') AS graduation_date,
              g.name AS group_name,
              f.id AS faculty_id, f.name_kz AS faculty_kz, f.name_ru AS faculty_ru, f.name_en AS faculty_en,
              sp.code AS specialty_code, sp.name_kz AS specialty_kz, sp.name_ru AS specialty_ru, sp.name_en AS specialty_en,
              sf.id AS form_id, sf.name_kz AS form_kz, sf.name_ru AS form_ru, sf.name_en AS form_en,
              st.code AS status_code, st.name_kz AS status_kz, st.name_ru AS status_ru
         FROM students s
         JOIN study_groups g ON g.id = s.group_id
         JOIN specialties sp ON sp.id = g.specialty_id
         JOIN faculties f ON f.id = sp.faculty_id
         JOIN study_forms sf ON sf.id = s.study_form_id
         JOIN student_statuses st ON st.code = s.status_code
        WHERE s.student_id = $1`,
      [studentId],
    );
    const row = result.rows[0];
    if (!row) return null;

    return {
      studentId: row.student_id,
      lastName: row.last_name,
      firstName: row.first_name,
      patronymic: row.patronymic,
      faculty: { id: row.faculty_id, kz: row.faculty_kz, ru: row.faculty_ru, en: row.faculty_en },
      specialty: { code: row.specialty_code, kz: row.specialty_kz, ru: row.specialty_ru, en: row.specialty_en },
      courseNumber: row.course_number,
      groupName: row.group_name,
      studyForm: { id: row.form_id, kz: row.form_kz, ru: row.form_ru, en: row.form_en },
      status: { code: row.status_code, kz: row.status_kz, ru: row.status_ru },
      enrollmentDate: row.enrollment_date,
      graduationDate: row.graduation_date,
    };
  }
}
