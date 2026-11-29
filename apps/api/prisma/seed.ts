// Development seed: roles, the default approval workflow and FICTIONAL student and staff accounts.
// Students log in with their full name, staff with their email. Every demo account gets the
// password from SEED_DEMO_PASSWORD (never hardcoded). Re-running the seed resets those passwords.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeLoginKey } from "../src/auth/login-key.js";
import { hashPassword, PASSWORD_MIN_LENGTH } from "../src/auth/password-hash.js";
import { PrismaClient } from "../src/generated/prisma/client.js";
import type { RoleName } from "../src/generated/prisma/enums.js";
import { MOCK_STUDENTS } from "../src/students/providers/mock-students.js";
import { DEFAULT_WORKFLOW } from "../src/workflow/workflow-rules.js";

const AUTH_PROVIDER = "local";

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
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "";
  if (demoPassword.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`SEED_DEMO_PASSWORD must be set to at least ${PASSWORD_MIN_LENGTH} characters`);
  }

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

    const passwordHash = await hashPassword(demoPassword);

    const studentRole = await prisma.role.findUniqueOrThrow({ where: { name: "STUDENT" } });
    for (const student of MOCK_STUDENTS) {
      const loginKey = normalizeLoginKey(student.fullName);
      const user = await prisma.user.upsert({
        where: { authProvider_externalUserId: { authProvider: AUTH_PROVIDER, externalUserId: student.externalStudentId } },
        update: { loginKey, passwordHash },
        create: { authProvider: AUTH_PROVIDER, externalUserId: student.externalStudentId, loginKey, passwordHash },
      });
      await prisma.userRole.createMany({ data: [{ userId: user.id, roleId: studentRole.id }], skipDuplicates: true });
    }

    for (const staff of TEST_STAFF) {
      const loginKey = normalizeLoginKey(staff.email);
      const user = await prisma.user.upsert({
        where: { authProvider_externalUserId: { authProvider: AUTH_PROVIDER, externalUserId: staff.externalUserId } },
        update: { displayName: staff.displayName, jobTitle: staff.jobTitle, email: staff.email, loginKey, passwordHash },
        create: {
          authProvider: AUTH_PROVIDER,
          externalUserId: staff.externalUserId,
          displayName: staff.displayName,
          jobTitle: staff.jobTitle,
          email: staff.email,
          loginKey,
          passwordHash,
        },
      });
      const roles = await prisma.role.findMany({ where: { name: { in: staff.roles } } });
      await prisma.userRole.createMany({
        data: roles.map((role) => ({ userId: user.id, roleId: role.id })),
        skipDuplicates: true,
      });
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
