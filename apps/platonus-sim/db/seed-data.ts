// FICTIONAL reference data and students for the Platonus simulator.
// Names are random combinations of common first names and surnames; none is a real person.

export const ACADEMIC_YEAR_START = 2025; // course = ACADEMIC_YEAR_START - admission year + 1

export const FACULTIES = [
  { id: 1, kz: "Экономика факультеті", ru: "Экономический факультет", en: "Faculty of Economics" },
  { id: 2, kz: "Құқық факультеті", ru: "Юридический факультет", en: "Faculty of Law" },
  { id: 3, kz: "Гуманитарлық ғылымдар факультеті", ru: "Факультет гуманитарных наук", en: "Faculty of Humanities" },
  { id: 4, kz: "Ақпараттық технологиялар факультеті", ru: "Факультет информационных технологий", en: "Faculty of Information Technology" },
] as const;

export const SPECIALTIES = [
  { id: 1, facultyId: 1, code: "6B04101", prefix: "ЭК", kz: "Экономика", ru: "Экономика", en: "Economics" },
  { id: 2, facultyId: 1, code: "6B04103", prefix: "ҚР", kz: "Қаржы", ru: "Финансы", en: "Finance" },
  { id: 3, facultyId: 1, code: "6B04104", prefix: "ЕА", kz: "Есеп және аудит", ru: "Учёт и аудит", en: "Accounting and Auditing" },
  { id: 4, facultyId: 2, code: "6B04201", prefix: "ЮР", kz: "Құқықтану", ru: "Юриспруденция", en: "Jurisprudence" },
  { id: 5, facultyId: 3, code: "6B02301", prefix: "АИ", kz: "Аударма ісі", ru: "Переводческое дело", en: "Translation Studies" },
  { id: 6, facultyId: 3, code: "6B01701", prefix: "ҚТ", kz: "Қазақ тілі мен әдебиеті", ru: "Казахский язык и литература", en: "Kazakh Language and Literature" },
  { id: 7, facultyId: 4, code: "6B06101", prefix: "АЖ", kz: "Ақпараттық жүйелер", ru: "Информационные системы", en: "Information Systems" },
] as const;

export const STUDY_FORMS = [
  { id: 1, kz: "күндізгі", ru: "очная", en: "full-time" },
  { id: 2, kz: "сырттай", ru: "заочная", en: "part-time" },
] as const;

export const STATUSES = [
  { code: 1, kz: "Білім алушы", ru: "Обучающийся" },
  { code: 2, kz: "Академиялық демалыс", ru: "Академический отпуск" },
  { code: 3, kz: "Түлек", ru: "Выпускник" },
  { code: 4, kz: "Оқудан шығарылған", ru: "Отчислен" },
] as const;

export interface SeedStudent {
  studentId: string;
  lastName: string;
  firstName: string;
  patronymic: string | null;
  group: string; // e.g. "ЭК-23-1": specialty prefix, admission year, number
  course: number;
  studyFormId: 1 | 2;
  statusCode: 1 | 2 | 3 | 4;
  enrollmentDate: string; // ISO date
  graduationDate: string | null;
}

// Hand-written students with predictable ids (they match the UniDocs demo accounts).
// PL-100001..PL-100005 match apps/api/src/students/providers/mock-students.ts.
export const FIXED_STUDENTS: readonly SeedStudent[] = [
  { studentId: "PL-100001", lastName: "Сейітова", firstName: "Айгерім", patronymic: "Нұрланқызы", group: "ЭК-23-1", course: 3, studyFormId: 1, statusCode: 1, enrollmentDate: "2023-09-01", graduationDate: null },
  { studentId: "PL-100002", lastName: "Жақсыбеков", firstName: "Данияр", patronymic: "Ерланұлы", group: "ЮР-24-2", course: 2, studyFormId: 1, statusCode: 1, enrollmentDate: "2024-09-01", graduationDate: null },
  { studentId: "PL-100003", lastName: "Құрманғалиева", firstName: "Әлия", patronymic: "Бақытжанқызы", group: "АИ-22-1", course: 4, studyFormId: 1, statusCode: 1, enrollmentDate: "2022-09-01", graduationDate: null },
  { studentId: "PL-100004", lastName: "Оспанов", firstName: "Тимур", patronymic: "Асқарұлы", group: "ҚР-24-1", course: 2, studyFormId: 1, statusCode: 2, enrollmentDate: "2024-09-01", graduationDate: null },
  { studentId: "PL-100005", lastName: "Ахметова", firstName: "Мадина", patronymic: "Серікқызы", group: "ЮР-21-1", course: 4, studyFormId: 1, statusCode: 3, enrollmentDate: "2021-09-01", graduationDate: "2025-06-30" },
  { studentId: "PL-100006", lastName: "Төлеуов", firstName: "Әділет", patronymic: "Маратұлы", group: "АЖ-23-1", course: 3, studyFormId: 1, statusCode: 4, enrollmentDate: "2023-09-01", graduationDate: null },
  { studentId: "PL-100007", lastName: "Есенова", firstName: "Дана", patronymic: "Талғатқызы", group: "ҚТ-24-1", course: 2, studyFormId: 2, statusCode: 1, enrollmentDate: "2024-09-01", graduationDate: null },
  { studentId: "PL-100008", lastName: "Серікбаев", firstName: "Санжар", patronymic: null, group: "АЖ-25-1", course: 1, studyFormId: 1, statusCode: 1, enrollmentDate: "2025-09-01", graduationDate: null },
];

const MALE_NAMES = ["Арман", "Ерлан", "Нұрсұлтан", "Дәулет", "Бауыржан", "Ержан", "Алибек", "Мақсат", "Елдос", "Нұрлан", "Темірлан", "Ілияс", "Азамат", "Жандос", "Ерасыл"];
const FEMALE_NAMES = ["Аружан", "Жансая", "Әсел", "Гүлназ", "Мөлдір", "Аяулым", "Томирис", "Інжу", "Балнұр", "Динара", "Камила", "Сабина", "Ұлдана", "Айша", "Назерке"];
// Male forms; the female form adds "а".
const SURNAMES = ["Абдрахманов", "Байжанов", "Қасымов", "Нұрпейісов", "Жұмабаев", "Мұқанов", "Омаров", "Сағынтаев", "Әбілов", "Исаев", "Құдайбергенов", "Тұрсынов", "Әлімжанов", "Бекенов", "Сәрсенбаев"];
const FATHER_NAMES = ["Серік", "Бақыт", "Ерлан", "Нұрлан", "Қайрат", "Марат", "Талғат", "Жанат", "Болат", "Асқар", "Ғабит", "Руслан"];

// Small deterministic PRNG so every setup produces the same students.
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateStudents(count: number, firstNumber = 100011, seed = 2026): SeedStudent[] {
  const random = mulberry32(seed);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const students: SeedStudent[] = [];

  for (let index = 0; index < count; index++) {
    const female = random() < 0.5;
    const specialty = pick(SPECIALTIES);
    const roll = random();
    const statusCode: SeedStudent["statusCode"] = roll < 0.8 ? 1 : roll < 0.87 ? 2 : roll < 0.95 ? 3 : 4;

    // Graduates finished 1–3 years ago; everyone else is in course 1–4.
    const admissionYear =
      statusCode === 3
        ? ACADEMIC_YEAR_START - 4 - Math.floor(random() * 3)
        : ACADEMIC_YEAR_START - Math.floor(random() * 4);
    const course = statusCode === 3 ? 4 : ACADEMIC_YEAR_START - admissionYear + 1;
    const father = pick(FATHER_NAMES);

    students.push({
      studentId: `PL-${firstNumber + index}`,
      lastName: pick(SURNAMES) + (female ? "а" : ""),
      firstName: pick(female ? FEMALE_NAMES : MALE_NAMES),
      patronymic: random() < 0.95 ? father + (female ? "қызы" : "ұлы") : null,
      group: `${specialty.prefix}-${String(admissionYear).slice(2)}-${1 + Math.floor(random() * 2)}`,
      course,
      studyFormId: random() < 0.9 ? 1 : 2,
      statusCode,
      enrollmentDate: `${admissionYear}-09-01`,
      graduationDate: statusCode === 3 ? `${admissionYear + 4}-06-30` : null,
    });
  }
  return students;
}
