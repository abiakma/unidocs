import { Link, Navigate, useSearchParams } from "react-router";
import { LOGIN_PAGE, type LoginAudience, loginUrl } from "../api/client";
import { homePathFor, useAuth } from "../auth/AuthProvider";
import { PageSkeleton } from "../components/Skeleton";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/messages/kk";

const ERROR_KEYS: Record<string, (audience: LoginAudience) => MessageKey> = {
  state: () => "login.error.state",
  denied: () => "login.error.denied",
  unavailable: () => "login.error.unavailable",
  wrongPortal: (audience) => `login.error.wrongPortal.${audience}`,
};

const TEXTS = {
  student: {
    title: "login.student.title",
    text: "login.student.text",
    button: "login.student.button",
    switchText: "login.student.switch",
    other: "staff",
  },
  staff: {
    title: "login.staff.title",
    text: "login.staff.text",
    button: "login.staff.button",
    switchText: "login.staff.switch",
    other: "student",
  },
} as const satisfies Record<LoginAudience, Record<string, string>>;

// Separate entry points: /login for students, /staff/login for university staff.
export function LoginPage({ audience }: { audience: LoginAudience }) {
  const { t } = useI18n();
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const errorParam = params.get("error");
  const errorKey = errorParam && Object.hasOwn(ERROR_KEYS, errorParam) ? ERROR_KEYS[errorParam]!(audience) : null;
  const texts = TEXTS[audience];

  if (loading) return <PageSkeleton cards={1} />;
  if (user) return <Navigate to={homePathFor(user.roles)} replace />;

  return (
    <div className="mx-auto max-w-md space-y-3">
      <section className={`panel space-y-4 text-center ${audience === "staff" ? "border-t-4 border-t-accent" : "border-t-4 border-t-brand"}`}>
        <h1 className="m-0 text-2xl font-bold">{t(texts.title)}</h1>
        {errorKey && (
          <p className="m-0 rounded-md bg-red-50 px-4 py-3 text-danger" role="alert">
            {t(errorKey)}
          </p>
        )}
        <p className="m-0 text-muted">{t(texts.text)}</p>
        <a href={loginUrl(audience)} className="btn btn-primary w-full">
          {t(texts.button)}
        </a>
      </section>
      <p className="m-0 text-center text-sm">
        <Link to={LOGIN_PAGE[texts.other]}>{t(texts.switchText)} →</Link>
      </p>
    </div>
  );
}
