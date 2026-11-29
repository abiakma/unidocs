// Development seed: roles, the default approval workflow and FICTIONAL student and staff accounts.
// Students log in with "Surname_Name", staff with their email.
// Passwords: each new account gets a random 4-character password (letters and digits), printed
// once below, because only its hash is stored. Existing passwords are kept, so restarts do not
// change them. SEED_RESET_PASSWORDS=true gives every demo account a new random password.
// SEED_DEMO_PASSWORD (optional) gives all of them the same known password instead (used by tests).
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeLoginKey, studentLoginName } from "../src/auth/login-key.js";
import { DEMO_PASSWORD_LENGTH, generateDemoPassword, hashPassword } from "../src/auth/password-hash.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import type { RoleName } from "../src/generated/prisma/enums.js";
import { MOCK_STUDENTS } from "../src/students/providers/mock-students.js";
import { DEFAULT_WORKFLOW } from "../src/workflow/workflow-rules.js";

const AUTH_PROVIDER = "local";

interface DemoAccount {
  externalUserId: string;
  login: string;
  profile: { displayName?: string; jobTitle?: string; email?: string };
  roleIds: number[];
}

const ROLES: RoleName[] = ["STUDENT", "SPECIALIST", "ACCOUNTANT", "AUTHORIZED_SIGNER", "SYSTEM_ADMIN"];

const TEST_STAFF: { externalUserId: string; displayName: string; jobTitle: string; email: string; roles: RoleName[] }[] = [
  {
    externalUserId: "staff-specialist",
    displayName: "Тестова Әсем",
    jobTitle: "Тіркеу бөлімінің маманы (ТЕСТ)",
    email: "specialist@test.local",
    roles: ["SPECIALIST"],
  },
  {
    externalUserId: "staff-accountant",
    displayName: "Тестов Ерлан",
    jobTitle: "Бухгалтер (ТЕСТ)",
    email: "accountant@test.local",
    roles: ["ACCOUNTANT"],
  },
  {
    externalUserId: "staff-signer",
    displayName: "Тестова Гүлнар",
    jobTitle: "Академиялық мәселелер жөніндегі проректор (ТЕСТ)",
    email: "signer@test.local",
    roles: ["AUTHORIZED_SIGNER"],
  },
  {
    externalUserId: "staff-admin",
    displayName: "Тестов Арман",
    jobTitle: "Жүйе әкімшісі (ТЕСТ)",
    email: "admin@test.local",
    roles: ["SYSTEM_ADMIN"],
  },
];

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The development seed must not run in production");
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const fixedPassword = process.env.SEED_DEMO_PASSWORD?.trim() || null;
  if (fixedPassword !== null && fixedPassword.length < DEMO_PASSWORD_LENGTH) {
    throw new Error(`SEED_DEMO_PASSWORD must have at least ${DEMO_PASSWORD_LENGTH} characters`);
  }
  const resetPasswords = process.env.SEED_RESET_PASSWORDS === "true" || fixedPassword !== null;

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    for (const name of ROLES) {
      await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
    }

    const defaultSteps = await prisma.workflowStep.count({ where: { certificateType: null } });
    if (defaultSteps === 0) {
      await prisma.workflowStep.createMany({
        data: DEFAULT_WORKFLOW.map((step, index) => ({ certificateType: null, stepOrder: index, role: step.role, name: step.name })),
      });
    }

    const studentRole = await prisma.role.findUniqueOrThrow({ where: { name: "STUDENT" } });
    const accounts: DemoAccount[] = [
      ...MOCK_STUDENTS.map((student) => ({
        externalUserId: student.externalStudentId,
        login: studentLoginName(student.fullName),
        profile: {},
        roleIds: [studentRole.id],
      })),
      ...(await Promise.all(
        TEST_STAFF.map(async (staff) => ({
          externalUserId: staff.externalUserId,
          login: staff.email,
          profile: { displayName: staff.displayName, jobTitle: staff.jobTitle, email: staff.email },
          roleIds: (await prisma.role.findMany({ where: { name: { in: staff.roles } } })).map((role) => role.id),
        })),
      )),
    ];

    const loginKeys = accounts.map((account) => normalizeLoginKey(account.login));
    if (new Set(loginKeys).size !== loginKeys.length) throw new Error("Two demo accounts have the same login");

    const newPasswords: { login: string; password: string }[] = [];
    for (const account of accounts) {
      const where = { authProvider_externalUserId: { authProvider: AUTH_PROVIDER, externalUserId: account.externalUserId } };
      const existing = await prisma.user.findUnique({ where });
      let passwordHash = existing?.passwordHash ?? null;
      if (resetPasswords || passwordHash === null) {
        const password = fixedPassword ?? generateDemoPassword();
        passwordHash = await hashPassword(password);
        newPasswords.push({ login: account.login, password });
      }
      const data = { ...account.profile, loginKey: normalizeLoginKey(account.login), passwordHash };
      const user = await prisma.user.upsert({
        where,
        update: data,
        create: { authProvider: AUTH_PROVIDER, externalUserId: account.externalUserId, ...data },
      });
      await prisma.userRole.createMany({
        data: account.roleIds.map((roleId) => ({ userId: user.id, roleId })),
        skipDuplicates: true,
      });
    }

    if (newPasswords.length > 0 && fixedPassword === null) {
      // Shown only now: the database keeps just the hash.
      console.log("\nNew demo passwords (save them now, they cannot be shown again):");
      console.table(newPasswords);
    } else if (newPasswords.length === 0) {
      console.log("Demo passwords unchanged. Run with SEED_RESET_PASSWORDS=true to generate new ones.");
    }

    console.log(
      `Seeded ${ROLES.length} roles, default workflow, ${MOCK_STUDENTS.length} fictional students and ${TEST_STAFF.length} fictional staff accounts.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
