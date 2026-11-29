import { type FormEvent, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { ApiError } from "../api/client";
import { authApi } from "../api/endpoints";
import { homePathFor, useAuth } from "../auth/AuthProvider";
import { PageSkeleton } from "../components/Skeleton";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/messages/kk";

// Errors that the (future) Platonus SSO callback reports through ?error=...
const SSO_ERROR_KEYS: Record<string, MessageKey> = {
  state: "login.error.state",
  denied: "login.error.denied",
  unavailable: "login.error.unavailable",
};

const LOGIN_MAX_LENGTH = 200;
const PASSWORD_MAX_LENGTH = 128;

export function loginErrorKey(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 400) return "login.error.invalid";
    if (error.status === 429) return "login.error.tooMany";
  }
  return "login.error.unavailable";
}

export function LoginPage() {
  const { t } = useI18n();
  const { user, loading, refresh } = useAuth();
  const [params] = useSearchParams();
  const ssoError = SSO_ERROR_KEYS[params.get("error") ?? ""] ?? null;

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);

  if (loading) return <PageSkeleton cards={1} />;
  if (user) return <Navigate to={homePathFor(user.roles)} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrorKey(null);
    try {
      await authApi.passwordLogin(login.trim(), password);
      // Loads the new session; the redirect above then sends the user to their dashboard.
      await refresh();
    } catch (caught) {
      setErrorKey(loginErrorKey(caught));
      setPassword("");
      setBusy(false);
    }
  }

  const shownError = errorKey ?? ssoError;

  return (
    <div className="mx-auto max-w-md">
      <section className="panel space-y-4">
        <div className="space-y-1 text-center">
          <h1 className="m-0 text-2xl font-bold">{t("login.title")}</h1>
          <p className="m-0 text-muted">{t("login.text")}</p>
        </div>

        {shownError && (
          <p id="login-error" className="m-0 rounded-md bg-red-50 px-4 py-3 text-danger" role="alert">
            {t(shownError)}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login" className="mb-1 block font-semibold">
              {t("login.loginLabel")}
            </label>
            <input
              id="login"
              name="username"
              className="field-input"
              autoComplete="username"
              required
              maxLength={LOGIN_MAX_LENGTH}
              value={login}
              aria-describedby="login-hint"
              aria-invalid={errorKey === "login.error.invalid"}
              onChange={(event) => setLogin(event.target.value)}
            />
            <p id="login-hint" className="m-0 mt-1 text-sm text-muted">
              {t("login.loginHint")}
            </p>
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block font-semibold">
              {t("login.passwordLabel")}
            </label>
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              className="field-input"
              autoComplete="current-password"
              required
              maxLength={PASSWORD_MAX_LENGTH}
              value={password}
              aria-invalid={errorKey === "login.error.invalid"}
              onChange={(event) => setPassword(event.target.value)}
            />
            <label htmlFor="show-password" className="mt-2 flex items-center gap-2 text-sm font-normal">
              <input
                id="show-password"
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
              />
              {t("login.showPassword")}
            </label>
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={busy || !login.trim() || !password}>
            {busy ? t("login.submitting") : t("login.button")}
          </button>
        </form>

        <p className="m-0 text-center text-sm text-muted">{t("login.staffNote")}</p>
      </section>
    </div>
  );
}
