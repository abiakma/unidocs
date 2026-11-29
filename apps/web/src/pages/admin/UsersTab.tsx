import { type FormEvent, useState } from "react";
import { adminApi } from "../../api/endpoints";
import { type AdminUser, type RoleName, STAFF_ROLE_NAMES } from "../../api/types";
import { useAuth } from "../../auth/AuthProvider";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { PageSkeleton } from "../../components/Skeleton";
import { EmptyState, ErrorState } from "../../components/States";
import { useToast } from "../../components/Toasts";
import { useApi } from "../../hooks/useApi";
import { useErrorMessage } from "../../hooks/useErrorMessage";
import { useI18n } from "../../i18n/I18nProvider";

function RoleCheckboxes({ value, onChange, idPrefix }: { value: RoleName[]; onChange: (roles: RoleName[]) => void; idPrefix: string }) {
  const { t } = useI18n();
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1 font-semibold">{t("admin.users.roles")}</legend>
      <div className="grid gap-1 sm:grid-cols-2">
        {STAFF_ROLE_NAMES.map((role) => (
          <label key={role} htmlFor={`${idPrefix}-${role}`} className="flex items-center gap-2 font-normal">
            <input
              id={`${idPrefix}-${role}`}
              type="checkbox"
              checked={value.includes(role)}
              onChange={(event) => onChange(event.target.checked ? [...value, role] : value.filter((item) => item !== role))}
            />
            {t(`role.${role}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const EMPTY_STAFF_FORM = { externalUserId: "", displayName: "", jobTitle: "", email: "", password: "" };

function CreateStaffForm({ onCreated }: { onCreated: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const describe = useErrorMessage();
  const [form, setForm] = useState(EMPTY_STAFF_FORM);
  const [roles, setRoles] = useState<RoleName[]>([]);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await adminApi.createUser({
        externalUserId: form.externalUserId.trim(),
        displayName: form.displayName.trim(),
        jobTitle: form.jobTitle.trim(),
        email: form.email.trim(),
        password: form.password,
        roles,
      });
      toast.success(t("admin.users.created"));
      setForm(EMPTY_STAFF_FORM);
      setRoles([]);
      onCreated();
    } catch (error) {
      toast.error(describe(error));
    } finally {
      setBusy(false);
    }
  }

  const fields = [
    { name: "externalUserId", label: t("admin.users.externalId"), type: "text", autoComplete: "off", hint: null },
    { name: "displayName", label: t("admin.users.name"), type: "text", autoComplete: "off", hint: null },
    { name: "jobTitle", label: t("admin.users.jobTitle"), type: "text", autoComplete: "off", hint: null },
    { name: "email", label: t("admin.users.email"), type: "email", autoComplete: "off", hint: null },
    { name: "password", label: t("admin.users.password"), type: "password", autoComplete: "new-password", hint: t("admin.users.passwordHint") },
  ] as const;

  return (
    <details className="panel">
      <summary className="cursor-pointer font-semibold text-brand">{t("admin.users.create")}</summary>
      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.name}>
            <label htmlFor={`new-${field.name}`} className="mb-1 block font-semibold">
              {field.label}
            </label>
            <input
              id={`new-${field.name}`}
              type={field.type}
              className="field-input"
              required
              autoComplete={field.autoComplete}
              minLength={field.name === "password" ? PASSWORD_MIN_LENGTH : undefined}
              maxLength={field.name === "password" ? PASSWORD_MAX_LENGTH : 150}
              aria-describedby={field.hint ? `new-${field.name}-hint` : undefined}
              value={form[field.name]}
              onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}
            />
            {field.hint && (
              <p id={`new-${field.name}-hint`} className="m-0 mt-1 text-sm text-muted">
                {field.hint}
              </p>
            )}
          </div>
        ))}
        <div className="sm:col-span-2">
          <RoleCheckboxes value={roles} onChange={setRoles} idPrefix="new-role" />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || roles.length === 0 || form.password.length < PASSWORD_MIN_LENGTH}
          >
            {busy ? t("common.saving") : t("admin.users.create")}
          </button>
        </div>
      </form>
    </details>
  );
}

export function UsersTab() {
  const { t } = useI18n();
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const describe = useErrorMessage();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const { data, error, loading, reload } = useApi((signal) => adminApi.users(query, signal), [query]);

  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [roles, setRoles] = useState<RoleName[]>([]);
  const [busy, setBusy] = useState(false);

  async function saveRoles() {
    if (!editing) return;
    setBusy(true);
    try {
      await adminApi.updateRoles(editing.id, roles);
      toast.success(t("admin.users.rolesSaved"));
      setEditing(null);
      reload();
    } catch (caught) {
      toast.error(describe(caught));
    } finally {
      setBusy(false);
    }
  }

  async function savePassword() {
    if (!passwordTarget || newPassword.length < PASSWORD_MIN_LENGTH) return;
    setBusy(true);
    try {
      await adminApi.setPassword(passwordTarget.id, newPassword);
      toast.success(t("admin.users.passwordSaved"));
      setPasswordTarget(null);
      setNewPassword("");
      reload();
    } catch (caught) {
      toast.error(describe(caught));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(target: AdminUser) {
    try {
      await adminApi.updateStatus(target.id, !target.isActive);
      toast.success(t("admin.users.statusSaved"));
      reload();
    } catch (caught) {
      toast.error(describe(caught));
    }
  }

  return (
    <div className="space-y-4">
      <form
        role="search"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(search.trim());
        }}
      >
        <div className="min-w-60 flex-1">
          <label htmlFor="user-search" className="mb-1 block font-semibold">
            {t("admin.users.searchLabel")}
          </label>
          <input id="user-search" className="field-input" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <button type="submit" className="btn btn-secondary">
          {t("common.search")}
        </button>
      </form>

      <CreateStaffForm onCreated={reload} />
      <p className="m-0 text-sm text-muted">
        {t("admin.users.selfNote")} {t("admin.users.studentNote")}
      </p>

      {loading && <PageSkeleton cards={1} />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data?.length === 0 && <EmptyState message={t("admin.users.empty")} />}

      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-[10px] border border-line">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th scope="col" className="px-3 py-2">{t("admin.users.name")}</th>
                <th scope="col" className="px-3 py-2">{t("admin.users.externalId")}</th>
                <th scope="col" className="px-3 py-2">{t("admin.users.roles")}</th>
                <th scope="col" className="px-3 py-2">{t("common.status")}</th>
                <th scope="col" className="px-3 py-2">
                  <span className="sr-only">{t("common.open")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((item) => {
                const isSelf = item.id === currentUser?.id;
                const isStudent = item.roles.includes("STUDENT");
                return (
                  <tr key={item.id} className="border-t border-line align-top">
                    <td className="px-3 py-2">
                      {item.displayName ?? "—"}
                      {isSelf && <span className="text-muted"> ({t("admin.users.you")})</span>}
                      {!item.hasPassword && <span className="text-xs text-danger"> ({t("admin.users.noPassword")})</span>}
                      {item.jobTitle && <div className="text-xs text-muted">{item.jobTitle}</div>}
                    </td>
                    <td className="px-3 py-2 font-mono">{item.externalUserId}</td>
                    <td className="px-3 py-2">{item.roles.map((role) => t(`role.${role}`)).join(", ")}</td>
                    <td className="px-3 py-2">{item.isActive ? t("admin.users.active") : t("admin.users.inactive")}</td>
                    <td className="px-3 py-2">
                      {!isSelf && (
                        <div className="flex flex-wrap gap-2">
                          {!isStudent && (
                            <button
                              type="button"
                              className="btn btn-secondary px-2 py-1 text-sm"
                              onClick={() => {
                                setEditing(item);
                                setRoles(item.roles);
                              }}
                            >
                              {t("admin.users.editRoles")}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary px-2 py-1 text-sm"
                            onClick={() => {
                              setPasswordTarget(item);
                              setNewPassword("");
                            }}
                          >
                            {t("admin.users.setPassword")}
                          </button>
                          <button type="button" className="btn btn-danger px-2 py-1 text-sm" onClick={() => toggleActive(item)}>
                            {item.isActive ? t("admin.users.deactivate") : t("admin.users.activate")}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={editing !== null}
        title={t("admin.users.rolesTitle", { name: editing?.displayName ?? editing?.externalUserId ?? "" })}
        description={t("admin.users.selfNote")}
        confirmLabel={t("common.save")}
        busy={busy}
        onConfirm={saveRoles}
        onCancel={() => setEditing(null)}
      >
        <RoleCheckboxes value={roles} onChange={setRoles} idPrefix="edit-role" />
      </ConfirmDialog>

      <ConfirmDialog
        open={passwordTarget !== null}
        title={t("admin.users.passwordTitle", { name: passwordTarget?.displayName ?? passwordTarget?.externalUserId ?? "" })}
        description={t("admin.users.passwordNote")}
        confirmLabel={t("common.save")}
        busy={busy}
        onConfirm={savePassword}
        onCancel={() => {
          setPasswordTarget(null);
          setNewPassword("");
        }}
      >
        <label htmlFor="reset-password" className="mb-1 block font-semibold">
          {t("admin.users.password")}
        </label>
        <input
          id="reset-password"
          type="password"
          className="field-input"
          required
          autoComplete="new-password"
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={PASSWORD_MAX_LENGTH}
          aria-describedby="reset-password-hint"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
        />
        <p id="reset-password-hint" className="m-0 mt-1 text-sm text-muted">
          {t("admin.users.passwordHint")}
        </p>
      </ConfirmDialog>
    </div>
  );
}
