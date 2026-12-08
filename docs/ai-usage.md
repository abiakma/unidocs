# Use of AI assistance

This document explains which AI tools were used to build UniDocs, what they did, and how their output was checked before it was committed.

## Tools

| Tool | Used for |
| --- | --- |
| Claude Code | Generating and refactoring backend and frontend code, writing tests, drafting documentation and UML/ERD sources, reviewing changes |
| `code-reviewer` subagent ([`.claude/agents/code-reviewer.md`](../.claude/agents/code-reviewer.md)) | Project-specific review of each change for bugs, security, accessibility and project rules before committing |

Commits where AI wrote a significant part of the change carry a `Co-Authored-By: Claude` trailer, so the git history shows where AI was involved.

## Rules given to the AI

The AI followed written project rules, not free generation:

- [`agents.md`](../agents.md): allowed technologies, strict TypeScript with no `any`, backend authorization, no hardcoded secrets, Conventional Commits.
- **AI must not make official decisions.** It may help write code, find errors and classify requests. It must never approve, sign, revoke or issue documents, or change academic records. This is a product rule too: the application contains no AI component that takes these actions. Every approval and signature is a human staff action recorded in the audit log.

## How AI output was checked

AI output was treated as a draft. Each change went through these steps:

1. **Read the diff.** Every generated change was read before it was committed, especially authorization, workflow and validation code.
2. **Automated checks.** `npm run typecheck`, `npm run lint` and `npm test` had to pass. Since November 2026, GitHub Actions also runs them on every push ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)).
3. **Manual run.** The main journey was tested in the browser: request → specialist → accountant → signer → download PDF → scan the QR code.
4. **Review against the requirements.** Behaviour was compared with the approved SRS ([`specifications.md`](specifications.md)), not with what the AI proposed.

## Examples of corrected or adapted AI output

### Tests that failed because of the Node.js version

- **Problem:** `npm test` failed on the web app with `Failed to start forks worker … Cannot read properties of undefined (reading 'bind')`. The AI's first audit reported the frontend tests as broken.
- **Check:** The tests passed under Node 22. `jsdom` 30 declares `node: ^22.22.2 || ^24.15.0 || >=26`, and the machine was running Node 23.7, which is not supported. The README still said `node >= 20.19`, which was wrong.
- **Fix:** Pinned Node 22 in `.nvmrc` and in `engines`, updated the README, and added CI so the supported version is tested automatically (commit `build: require node 22 lts for test environment`).
- **Lesson:** Do not change working test code to make an error disappear. Find the real cause first.

### Ownership checks returning 404 instead of 403

- **Decision:** When a student opens another student's request or document, the API returns `404 Not Found`, not `403`. A `403` would confirm that the record exists. The end-to-end tests check this rule.

### Frontend tests failing with "Invalid Chai property"

- **Problem:** On Node 24 the staff dashboard tests failed with `Invalid Chai property: toBeInTheDocument`. One test file passed when run alone, so the failure was easy to miss.
- **Check:** The `@testing-library/jest-dom/vitest` side-effect import did not register the matchers under Vitest 5.
- **Fix:** Registered the matchers explicitly with `expect.extend(matchers)` in [`apps/web/src/test/setup.ts`](../apps/web/src/test/setup.ts). All 9 web tests pass (commit `fix(web): register jest-dom matchers explicitly in test setup`).

### Docker demo stack reusing the development database

- **Problem:** The first version of `deploy/compose.yaml` used the Compose project name `unidocs`, the same as the local development `docker-compose.yml`. On the first run it attached to the development database volume. No data was written because the password differed.
- **Fix:** Renamed the project to `unidocs-demo` and checked that the volumes are separate.

### Platonus simulator unreachable inside containers

- **Problem:** The simulator was hard-wired to listen on `127.0.0.1`, so the API container could not reach it.
- **Fix:** Added `PLATONUS_SIM_HOST` (default `127.0.0.1`); the Compose file sets `0.0.0.0` on the private network and publishes no port.

### Request to make documents "look real"

- **Request:** Remove the TEST marks so the demo looks like a real system.
- **Decision:** Removing the watermark was rejected: an unsigned PDF that looks like an official AHEU certificate is a forgery risk. Instead the watermark is shown in the document language (*ДЕМО / ЗАҢДЫ КҮШІ ЖОҚ*, *ДЕМО / БЕЗ ЮРИДИЧЕСКОЙ СИЛЫ*, *DEMO / NOT LEGALLY SIGNED*) and the fictional staff have realistic names.

### Mermaid diagram that did not render

- **Problem:** The runtime diagram in [`architecture.md`](architecture.md) used unquoted node labels such as `SSO[Platonus SSO\n(mock in dev)]`. Mermaid treats `(` inside an unquoted `[...]` label as a shape delimiter, so the diagram failed to parse, and `\n` is not a line break in flowchart labels.
- **Fix:** Quoted the labels and used `<br/>` for the line break, e.g. `SSO["Platonus SSO<br/>(mock in dev)"]` (commit `fd67ec1`, *docs: add SRS and UML diagrams for assignment 3*).
- **Lesson:** Generated diagrams must be checked in a renderer (GitHub preview or the Mermaid Live Editor), not only read as text.

### Login with Platonus passwords was not built

- **Request:** students should log in with their name and the password they use in Platonus.
- **Check:** UniDocs has no access to Platonus passwords. Asking students to type their Platonus password into another site would be credential collection (phishing) and against university rules.
- **Decision:** students log in with `Surname_Name` and a separate UniDocs password, stored only as a scrypt hash. Platonus SSO stays as the documented future option. The change from the SRS is written down in [`authentication-flow.md`](authentication-flow.md).
- **Verified by:** API e2e tests (wrong password and unknown login give the same answer, rate limit, JSON only, the hash never contains the password), web tests, and logging in through the real login page in a browser.

### Wording corrected: a hash is not encryption

- **Problem:** the first draft of the login page said passwords are stored as an "encrypted hash".
- **Fix:** hashing is one-way and cannot be decrypted, so the text now says "one-way hash" in all three languages.

<!--
TODO (student): add 1–2 examples from your own work before the defence, in the same format
(Problem / Check / Fix / Lesson). Only describe what really happened, you may be asked about it.
Candidates: the frontend migration to TypeScript (3336617), the approval workflow,
a validation rule or a translation.
-->

## What AI was not used for

- AI did not decide the requirements. They come from the approved SRS and the university's certificate process.
- AI has no access to real student data, Platonus credentials or signing keys. All data in the project is fictional.
- No AI service is called at runtime. The application does not send any data to an AI provider.
