-- Platonus simulator schema. FICTIONAL data only. Recreated by `npm run sim:db:setup`.

DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS study_groups;
DROP TABLE IF EXISTS specialties;
DROP TABLE IF EXISTS study_forms;
DROP TABLE IF EXISTS faculties;
DROP TABLE IF EXISTS student_statuses;

CREATE TABLE faculties (
  id      INTEGER PRIMARY KEY,
  name_kz TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_en TEXT NOT NULL
);

CREATE TABLE specialties (
  id         INTEGER PRIMARY KEY,
  faculty_id INTEGER NOT NULL REFERENCES faculties (id),
  code       TEXT    NOT NULL UNIQUE,
  name_kz    TEXT    NOT NULL,
  name_ru    TEXT    NOT NULL,
  name_en    TEXT    NOT NULL
);

CREATE TABLE study_groups (
  id             SERIAL PRIMARY KEY,
  specialty_id   INTEGER NOT NULL REFERENCES specialties (id),
  name           TEXT    NOT NULL UNIQUE,
  admission_year INTEGER NOT NULL
);

CREATE TABLE study_forms (
  id      INTEGER PRIMARY KEY,
  name_kz TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_en TEXT NOT NULL
);

-- 1 studying, 2 academic leave, 3 graduated, 4 expelled
CREATE TABLE student_statuses (
  code    INTEGER PRIMARY KEY,
  name_kz TEXT NOT NULL,
  name_ru TEXT NOT NULL
);

CREATE TABLE students (
  student_id      TEXT    PRIMARY KEY,
  last_name       TEXT    NOT NULL,
  first_name      TEXT    NOT NULL,
  patronymic      TEXT,
  group_id        INTEGER NOT NULL REFERENCES study_groups (id),
  course_number   INTEGER NOT NULL CHECK (course_number BETWEEN 1 AND 6),
  study_form_id   INTEGER NOT NULL REFERENCES study_forms (id),
  status_code     INTEGER NOT NULL REFERENCES student_statuses (code),
  enrollment_date DATE    NOT NULL,
  graduation_date DATE,
  CHECK (graduation_date IS NULL OR graduation_date > enrollment_date)
);
