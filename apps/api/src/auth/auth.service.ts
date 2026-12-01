import { ForbiddenException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuditAction, AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { STUDENT_DATA_PROVIDER, type StudentDataProvider } from "../students/student-data.types.js";
import { normalizeLoginKey } from "./login-key.js";
import { dummyPasswordHash, verifyPassword } from "./password-hash.js";
import type { ExternalIdentity } from "./providers/auth-provider.types.js";

export type PasswordLoginFailure = "unknown_login" | "no_password" | "wrong_password" | "inactive";

// One message for every failure, so the response never reveals whether a login exists.
export class InvalidCredentialsException extends UnauthorizedException {
  constructor(readonly reason: PasswordLoginFailure) {
    super("Invalid login or password");
  }
}

export interface ResolvedUser {
  id: string;
  roles: string[];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STUDENT_DATA_PROVIDER) private readonly students: StudentDataProvider,
  ) {}

  /**
   * Local login: student full name or staff email + password.
   * Accounts are never created here; students come from the seed or an administrator.
   */
  async verifyPasswordLogin(login: string, password: string): Promise<ResolvedUser> {
    const user = await this.prisma.user.findUnique({
      where: { loginKey: normalizeLoginKey(login) },
      include: { roles: { include: { role: true } } },
    });

    // Always run one hash comparison so unknown logins take as long as wrong passwords.
    const matches = await verifyPassword(password, user?.passwordHash ?? (await dummyPasswordHash()));

    if (!user) throw new InvalidCredentialsException("unknown_login");
    if (!user.passwordHash) throw new InvalidCredentialsException("no_password");
    if (!matches) throw new InvalidCredentialsException("wrong_password");
    if (!user.isActive) throw new InvalidCredentialsException("inactive");
    return { id: user.id, roles: user.roles.map((item) => item.role.name) };
  }

  /**
   * Maps a verified external identity to our user.
   * - Students are created on first login if the student data provider knows them.
   * - Staff must be provisioned in advance by a system administrator.
   */
  async resolveUser(identity: ExternalIdentity, ipAddress: string | null): Promise<ResolvedUser> {
    const existing = await this.prisma.user.findUnique({
      where: {
        authProvider_externalUserId: { authProvider: identity.provider, externalUserId: identity.externalUserId },
      },
      include: { roles: { include: { role: true } } },
    });

    if (existing) {
      if (!existing.isActive) throw new ForbiddenException("This account is deactivated");
      return { id: existing.id, roles: existing.roles.map((item) => item.role.name) };
    }

    if (identity.kind !== "student") {
      throw new ForbiddenException("Staff accounts must be provisioned by a system administrator");
    }

    const student = await this.students.getStudentById(identity.externalUserId);
    if (!student) throw new ForbiddenException("Student record not found");

    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          authProvider: identity.provider,
          externalUserId: identity.externalUserId,
          email: identity.email,
          roles: { create: { role: { connect: { name: "STUDENT" } } } },
        },
      });
      await this.audit.log(
        {
          userId: created.id,
          action: AuditAction.USER_PROVISIONED,
          entityType: "User",
          entityId: created.id,
          metadata: { provider: identity.provider, role: "STUDENT" },
          ipAddress,
        },
        tx,
      );
      return created;
    });

    return { id: user.id, roles: ["STUDENT"] };
  }
}
