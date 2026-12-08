import { randomBytes } from "node:crypto";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  Inject,
  Logger,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { CookieOptions, Response } from "express";
import { AuditAction, AuditService } from "../audit/audit.service.js";
import {
  type AppRequest,
  type AuthContext,
  clientIp,
  LOGIN_STATE_COOKIE,
  SESSION_COOKIE,
} from "../common/auth-context.js";
import { CurrentUser, Public } from "../common/decorators.js";
import { safeEqual } from "../common/guards.js";
import { APP_CONFIG, type AppConfig } from "../config/app-config.js";
import { AuthService, InvalidCredentialsException } from "./auth.service.js";
import { PasswordLoginDto } from "./dto/password-login.dto.js";
import { AUTH_PROVIDER, type AuthProvider } from "./providers/auth-provider.types.js";
import { SessionService } from "./session.service.js";

const LOGIN_STATE_TTL_MS = 10 * 60 * 1000;

export interface MeResponse {
  user: {
    id: string;
    displayName: string | null;
    roles: string[];
    authProvider: string;
    externalUserId: string;
  };
  csrfToken: string;
}

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    @Inject(AUTH_PROVIDER) private readonly provider: AuthProvider | null,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly authService: AuthService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  @Get("login")
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: "Start SSO login: redirects to Platonus (only when AUTH_PROVIDER=platonus)" })
  login(@Res() response: Response): void {
    const provider = this.requireSsoProvider();
    const state = randomBytes(24).toString("base64url");
    response.cookie(LOGIN_STATE_COOKIE, state, this.cookieOptions(LOGIN_STATE_TTL_MS, "/api/auth"));
    response.redirect(302, provider.buildAuthorizationUrl(state));
  }

  @Get("callback")
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: "Identity provider callback: creates a session and redirects to the web app" })
  async callback(
    @Query("code") code: string | undefined,
    @Query("state") state: string | undefined,
    @Req() request: AppRequest,
    @Res() response: Response,
  ): Promise<void> {
    const provider = this.requireSsoProvider();
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const expectedState = cookies?.[LOGIN_STATE_COOKIE];
    response.clearCookie(LOGIN_STATE_COOKIE, this.cookieOptions(0, "/api/auth"));
    const ipAddress = clientIp(request);

    if (typeof expectedState !== "string" || typeof state !== "string" || !safeEqual(state, expectedState)) {
      return this.redirectToLoginError(response, "state");
    }
    if (typeof code !== "string" || code.length === 0 || code.length > 2048) {
      return this.redirectToLoginError(response, "denied");
    }

    try {
      const identity = await provider.handleCallback(code);
      const user = await this.authService.resolveUser(identity, ipAddress);
      await this.startSession(request, response, user.id, identity.provider);
      response.redirect(302, new URL("/dashboard", this.config.webBaseUrl).toString());
    } catch (error) {
      const status = error instanceof HttpException ? error.getStatus() : 500;
      this.logger.warn(`Login failed with status ${status}`);
      await this.audit.log({
        userId: null,
        action: AuditAction.LOGIN_FAILED,
        entityType: "User",
        metadata: { provider: provider.name, status },
        ipAddress,
      });
      this.redirectToLoginError(response, status === 503 ? "unavailable" : "denied");
    }
  }

  @Post("password-login")
  @Public()
  @HttpCode(204)
  // Strict limit against password guessing: 10 attempts per minute per client.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: "Log in with full name (students) or email (staff) and password" })
  @ApiNoContentResponse({ description: "Logged in: the session cookie is set. Call GET /api/auth/me next." })
  @ApiUnauthorizedResponse({ description: "Invalid login or password (the same answer for every reason)" })
  @ApiTooManyRequestsResponse({ description: "Too many attempts" })
  async passwordLogin(
    @Body() dto: PasswordLoginDto,
    @Req() request: AppRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    if (this.config.authProvider !== "local") throw new NotFoundException();
    // JSON only: a cross-site HTML form cannot send JSON, which blocks login CSRF.
    if (!request.is("application/json")) throw new UnsupportedMediaTypeException("Use application/json");

    const ipAddress = clientIp(request);
    try {
      const user = await this.authService.verifyPasswordLogin(dto.login, dto.password);
      // A new session on every login (no session fixation); drop the previous one if any.
      if (request.auth) await this.sessions.destroy(request.auth.sessionId);
      await this.startSession(request, response, user.id, "local");
    } catch (error) {
      if (error instanceof InvalidCredentialsException) {
        await this.audit.log({
          userId: null,
          action: AuditAction.LOGIN_FAILED,
          entityType: "User",
          metadata: { provider: "local", reason: error.reason },
          ipAddress,
        });
      }
      throw error;
    }
  }

  @Get("me")
  @ApiCookieAuth()
  @ApiOperation({ summary: "Current session user and the CSRF token for state-changing requests" })
  @ApiOkResponse({ description: "Signed-in user" })
  me(@CurrentUser() user: AuthContext): MeResponse {
    return {
      user: {
        id: user.userId,
        displayName: user.displayName,
        roles: user.roles,
        authProvider: user.authProvider,
        externalUserId: user.externalUserId,
      },
      csrfToken: user.csrfToken,
    };
  }

  @Post("logout")
  @HttpCode(204)
  @ApiCookieAuth()
  @ApiOperation({ summary: "End the current session" })
  @ApiNoContentResponse()
  async logout(
    @CurrentUser() user: AuthContext,
    @Req() request: AppRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.destroy(user.sessionId);
    response.clearCookie(SESSION_COOKIE, this.cookieOptions(0, "/"));
    await this.audit.log({
      userId: user.userId,
      action: AuditAction.LOGOUT,
      entityType: "User",
      entityId: user.userId,
      ipAddress: clientIp(request),
    });
  }

  private requireSsoProvider(): AuthProvider {
    if (!this.provider) throw new NotFoundException("SSO login is not enabled");
    return this.provider;
  }

  private async startSession(request: AppRequest, response: Response, userId: string, provider: string): Promise<void> {
    const ipAddress = clientIp(request);
    const session = await this.sessions.create(userId, ipAddress, request.get("user-agent") ?? null);
    response.cookie(SESSION_COOKIE, session.token, this.cookieOptions(session.expiresAt.getTime() - Date.now(), "/"));
    await this.audit.log({
      userId,
      action: AuditAction.LOGIN,
      entityType: "User",
      entityId: userId,
      metadata: { provider },
      ipAddress,
    });
  }

  private cookieOptions(maxAgeMs: number, path: string): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.cookieSecure,
      sameSite: "lax",
      path,
      ...(maxAgeMs > 0 ? { maxAge: maxAgeMs } : {}),
    };
  }

  private redirectToLoginError(response: Response, reason: "state" | "denied" | "unavailable"): void {
    const url = new URL("/login", this.config.webBaseUrl);
    url.searchParams.set("error", reason);
    response.redirect(302, url.toString());
  }
}
