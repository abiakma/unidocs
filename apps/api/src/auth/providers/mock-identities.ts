import type { RoleName } from "../../generated/prisma/enums.js";
import type { IdentityKind } from "./auth-provider.types.js";

// FICTIONAL identities for the development mock login. Students match MOCK_STUDENTS;
// staff are provisioned by the seed script (prisma/seed.ts).
export interface MockIdentity {
  id: string;
  kind: IdentityKind;
  label: string;
  roleHint: RoleName;
  email: string | null;
}

export const MOCK_AUTH_PROVIDER_NAME = "mock";

export const MOCK_IDENTITIES: readonly MockIdentity[] = [
  { id: "PL-100001", kind: "student", label: "Сейітова Айгерім (3 курс, ACTIVE)", roleHint: "STUDENT", email: null },
  { id: "PL-100002", kind: "student", label: "Жақсыбеков Данияр (2 курс, ACTIVE)", roleHint: "STUDENT", email: null },
  { id: "PL-100003", kind: "student", label: "Құрманғалиева Әлия (4 курс, ACTIVE)", roleHint: "STUDENT", email: null },
  { id: "PL-100004", kind: "student", label: "Оспанов Тимур (ACADEMIC_LEAVE)", roleHint: "STUDENT", email: null },
  { id: "PL-100005", kind: "student", label: "Ахметова Мадина (GRADUATED)", roleHint: "STUDENT", email: null },
  { id: "PL-100006", kind: "student", label: "Төлеуов Әділет (EXPELLED)", roleHint: "STUDENT", email: null },
  { id: "PL-100007", kind: "student", label: "Есенова Дана (2 курс, сырттай, ACTIVE)", roleHint: "STUDENT", email: null },
  { id: "PL-100008", kind: "student", label: "Серікбаев Санжар (1 курс, ACTIVE)", roleHint: "STUDENT", email: null },
  { id: "PL-999999", kind: "student", label: "Platonus-та жоқ студент (кіру қатесін көрсету)", roleHint: "STUDENT", email: null },
  { id: "staff-specialist", kind: "staff", label: "Нұрланова Әсем (тіркеу бөлімінің маманы)", roleHint: "SPECIALIST", email: "specialist@demo.local" },
  { id: "staff-accountant", kind: "staff", label: "Бекболатов Ерлан (бухгалтер)", roleHint: "ACCOUNTANT", email: "accountant@demo.local" },
  { id: "staff-signer", kind: "staff", label: "Сәрсенбаева Гүлнар (проректор, қол қоюшы)", roleHint: "AUTHORIZED_SIGNER", email: "signer@demo.local" },
  { id: "staff-admin", kind: "staff", label: "Жұмабеков Арман (жүйе әкімшісі)", roleHint: "SYSTEM_ADMIN", email: "admin@demo.local" },
];
