# Authentication

## Principles

- **Students log in with `Surname_Name` (e.g. `Сейітова_Айгерім`), staff with their email**, plus a password that belongs to UniDocs.
- UniDocs **never asks for Platonus passwords**. It has no access to them, and collecting another system's password would be phishing. Single sign-on with Platonus stays possible later (see the end of this page).
- Passwords are stored **only as a one-way scrypt hash**. Nobody, including administrators, can read a password. They can only set a new one.
- Accounts are never created by logging in. Student accounts come from the seed (an admin screen for creating them is not built yet). Staff accounts are created by an administrator.
- Sessions are server-side. The browser only holds a random token in an HttpOnly cookie.

> **Change from the SRS.** The approved SRS describes login through Platonus SSO. The university has not provided SSO access, so the working system uses local password login and keeps the SSO provider as a documented extension point.

## Flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Web app
  participant A as API
  participant D as PostgreSQL
  B->>W: Enter Surname_Name or email + password
  W->>A: POST /api/auth/password-login (JSON)
  A->>A: Validate body, rate limit 10/min per client
  A->>A: Normalize login (case, spaces/underscores, ё/е)
  A->>D: Find user by login_key
  A->>A: scrypt-verify password (constant time, also for unknown logins)
  alt wrong login, wrong password, no password or deactivated
    A->>D: Audit auth.login_failed (reason)
    A-->>W: 401 "Invalid login or password"
  else valid
    A->>D: Create session (store SHA-256 of token), audit auth.login
    A-->>W: 204 + Set-Cookie unidocs_sid (HttpOnly)
    W->>A: GET /api/auth/me → user + csrfToken
    W->>W: Redirect to the dashboard of the user's role
  end
```

## Logins and passwords

| | Students | Staff |
| --- | --- | --- |
| Login | Surname and first name joined by `_`, e.g. `Сейітова_Айгерім` (built from the Platonus full name, without the patronymic) | Email, e.g. `specialist@test.local` |
| Stored as | `users.login_key` (normalized, unique) | `users.login_key` (normalized, unique) |
| Password set by | Seed (random 4 characters); an administrator can reset it | Administrator when creating the account (or the seed); an administrator can reset it |

- **Normalization** (`auth/login-key.ts`): Unicode NFC, trimmed, lower case, `ё` → `е`, any run of spaces or underscores becomes one `_`. `Сейітова_Айгерім`, `сейітова айгерім` and `  СЕЙІТОВА   Айгерім ` are the same login.
- **Logins are unique in the database.** Two students with the same surname and first name cannot both use `Surname_Name`. Real use would need a different login (student ID or email) for them. See *Known limitations* in the README.
- **Demo passwords** (`generateDemoPassword`): 4 random characters from `a–z` and `2–9` without look-alikes (`0 o 1 l i`), at least one letter and one digit, made with `crypto.randomInt`. About 900,000 combinations, so they rely on the rate limit; they are for the demo only.
- **Hashing** (`auth/password-hash.ts`): scrypt from `node:crypto` with N = 2^15, r = 8, p = 1, a random 16-byte salt and a 64-byte key. Stored as `scrypt$N$r$p$salt$hash`. Passwords set through the API must be 8 to 128 characters.
- **Administrators** set the initial staff password (`POST /api/admin/users`) and can set a new password for anyone (`PATCH /api/admin/users/:id/password`). A reset signs the user out on every device and is audited as `user.password_set`.

## Protection against attacks

| Threat | Protection |
| --- | --- |
| Password guessing | 10 attempts per minute per client (`429` afterwards); every failure is audited |
| Finding out which logins exist | One message for every failure; a dummy hash is checked for unknown logins so the timing is the same |
| Stolen database | Only scrypt hashes with random salts; session tokens stored as SHA-256 |
| Login CSRF (logging a victim into the attacker's account) | The endpoint accepts only `application/json` (`415` otherwise), which a cross-site HTML form cannot send |
| Session fixation | A new session is created on every login and an existing one is deleted |
| Passwords in logs | The password is never logged or returned. Admin responses expose only `hasPassword` |

## Sessions and CSRF

- Cookie `unidocs_sid`: 32 random bytes, `HttpOnly`, `SameSite=Lax`, `Secure` when `COOKIE_SECURE=true`, lifetime `SESSION_TTL_HOURS` (default 8).
- The database stores only the SHA-256 of the token. Logout deletes the session row. Deactivating a user or resetting their password deletes all of their sessions.
- Each session has its own CSRF token. The web app reads it from `GET /api/auth/me` and sends it as `X-CSRF-Token` on every state-changing request.

## Demo accounts

`npm run db:seed` creates these **fictional** accounts. Each new account gets a random 4-character password that is printed **once** (only its hash is stored):

| Login | Role | Notes |
| --- | --- | --- |
| `Сейітова_Айгерім` | Student (PL-100001) | ACTIVE, 3rd year |
| `Жақсыбеков_Данияр` | Student (PL-100002) | ACTIVE |
| `Құрманғалиева_Әлия` | Student (PL-100003) | ACTIVE |
| `Оспанов_Тимур` | Student (PL-100004) | ACADEMIC_LEAVE (cannot request certificates) |
| `Ахметова_Мадина` | Student (PL-100005) | GRADUATED (graduation certificate only) |
| `specialist@test.local` | SPECIALIST | |
| `accountant@test.local` | ACCOUNTANT | |
| `signer@test.local` | AUTHORIZED_SIGNER | |
| `admin@test.local` | SYSTEM_ADMIN | |

Running the seed again keeps existing passwords. `SEED_RESET_PASSWORDS=true npm run db:seed` gives every demo account a new random password. `SEED_DEMO_PASSWORD=...` gives all of them one known password instead (the e2e tests use a random one). The seed refuses to run in production.

## Future: Platonus SSO

Implementation lives in `apps/api/src/auth/providers/platonus-sso.provider.ts`. It is kept for when AHEU provides the official documentation; local password login can then be switched off with `AUTH_PROVIDER=platonus`. Steps:

1. Confirm the protocol (OAuth 2.0 / OpenID Connect / SAML) and register UniDocs as a client. Fill `PLATONUS_SSO_*` variables.
2. `buildAuthorizationUrl(state)`: build the documented authorization URL with `client_id`, `redirect_uri` (= `https://<host>/api/auth/callback`) and `state`. Use PKCE if supported.
3. `handleCallback(code)`: exchange the code **server-side**, validate the token/assertion signature, issuer, audience and expiry, and read the documented student ID claim. Return `{ provider: "platonus", externalUserId, kind: "student", email }`.
4. Decide how staff authenticate (university IdP or Platonus staff accounts) and set `kind: "staff"` accordingly; staff still have to be provisioned.
5. Set `AUTH_PROVIDER=platonus`, add tests with recorded (fictional) responses, and test against the university's test environment before production.
