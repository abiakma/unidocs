import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/AuthProvider";
import { kk } from "../i18n/messages/kk";
import { I18nProvider } from "../i18n/I18nProvider";
import { LoginPage } from "../pages/LoginPage";

const STUDENT_ME = {
  user: { id: "u1", displayName: null, roles: ["STUDENT"], authProvider: "local", externalUserId: "PL-100001" },
  csrfToken: "csrf",
};

function json(body: unknown, status: number): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// Fake API: /auth/me is 401 until a login succeeds; the login answers with `loginStatus`.
function mockApi(loginStatus: number) {
  let loggedIn = false;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/api/auth/password-login")) {
      if (loginStatus === 204) {
        loggedIn = true;
        return new Response(null, { status: 204 });
      }
      return json({ message: "Invalid login or password" }, loginStatus);
    }
    if (url.endsWith("/api/auth/me")) return loggedIn ? json(STUDENT_ME, 200) : json({ message: "Authentication required" }, 401);
    throw new Error(`Unexpected request ${init?.method ?? "GET"} ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderLogin() {
  render(
    <I18nProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/student" element={<p>student dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </I18nProvider>,
  );
}

async function fillAndSubmit(login: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText(kk["login.loginLabel"]), login);
  await user.type(screen.getByLabelText(kk["login.passwordLabel"]), password);
  await user.click(screen.getByRole("button", { name: kk["login.button"] }));
}

describe("LoginPage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the full name and password as JSON and opens the student dashboard", async () => {
    const fetchMock = mockApi(204);
    renderLogin();
    await fillAndSubmit("Сейітова Айгерім Нұрланқызы", "Demo-Parol-2026");

    expect(await screen.findByText("student dashboard")).toBeInTheDocument();
    const loginCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/api/auth/password-login"));
    expect(loginCall?.[1]).toMatchObject({ method: "POST", headers: expect.objectContaining({ "Content-Type": "application/json" }) });
    expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({ login: "Сейітова Айгерім Нұрланқызы", password: "Demo-Parol-2026" });
  });

  it("shows one error for wrong credentials and clears the password", async () => {
    mockApi(401);
    renderLogin();
    await fillAndSubmit("Сейітова Айгерім Нұрланқызы", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent(kk["login.error.invalid"]);
    expect(screen.getByLabelText(kk["login.passwordLabel"])).toHaveValue("");
  });

  it("tells the user to wait after too many attempts", async () => {
    mockApi(429);
    renderLogin();
    await fillAndSubmit("admin@test.local", "guess-guess");

    expect(await screen.findByRole("alert")).toHaveTextContent(kk["login.error.tooMany"]);
  });

  it("keeps the submit button disabled until both fields are filled", async () => {
    mockApi(204);
    renderLogin();
    const button = await screen.findByRole("button", { name: kk["login.button"] });
    expect(button).toBeDisabled();
    await userEvent.setup().type(screen.getByLabelText(kk["login.loginLabel"]), "admin@test.local");
    expect(button).toBeDisabled();
  });
});
