# Use of AI assistants

This project was developed with AI coding assistants (Claude Code and others). This page records how they were used, the rules they had to follow and where their output was checked, corrected or rejected.

## Rules given to the assistants

[agents.md](../agents.md) and [.cursorrules](../.cursorrules) are loaded by the tools on every session. They fix the stack (React 19, TypeScript, Vite, Tailwind, Node.js, PostgreSQL, Prisma), forbid explicit `any`, hardcoded secrets and committed `.env` files, require backend authorization checks, and state that AI must not approve, issue or revoke documents or change academic records.

A project-specific review agent ([.claude/agents/code-reviewer.md](../.claude/agents/code-reviewer.md)) checks changes for bugs, security, accessibility and these rules before commits.

## What the assistants were used for

| Area | AI assistance | Our responsibility |
| --- | --- | --- |
| Requirements, ERD, UML | Drafting and formatting | Content agreed with the approved assignments |
| Backend (NestJS, Prisma) | Generating modules, DTOs, tests | Reviewing business rules (workflow, roles, ownership), running tests |
| Frontend (React) | Components, i18n, tests | Checking user journeys in the browser |
| Integration design | Provider interfaces, Platonus simulator | Decision to keep real Platonus / NCALayer out of scope until official access exists |
| Deployment | Dockerfile, Compose, Caddy | Running and verifying the stack locally |

## Examples of checking and correcting AI output

These were found by running the code, not by reading the assistant's summary.

1. **Frontend tests silently broken** (December 2026). Three web tests failed with `Invalid Chai property: toBeInTheDocument`: the `@testing-library/jest-dom/vitest` side-effect import did not register the matchers under Vitest 5. A single test file passed on its own, so the failure was easy to miss. Fixed by registering the matchers explicitly in [apps/web/src/test/setup.ts](../apps/web/src/test/setup.ts); all 9 web tests now pass.
2. **Docker project name collision** (December 2026). The first version of the demo `deploy/compose.yaml` used the project name `unidocs`, the same as the local development `docker-compose.yml`. On the first run it reused the development database volume (no data was written because the password differed). Renamed the project to `unidocs-demo` and verified the volumes are separate.
3. **Prisma build failure in Docker** (December 2026). `prisma generate` failed during the image build because `prisma.config.ts` requires `DATABASE_URL`. Supplied a non-secret placeholder for the build step only.
4. **Simulator unreachable in containers** (December 2026). The Platonus simulator was hard-wired to `127.0.0.1`. Made the address configurable (`PLATONUS_SIM_HOST`), keeping localhost as the default.
5. **Pressure to hide the demo nature of documents** (December 2026). We asked for documents to look "real". Removing the watermark was rejected: an unsigned PDF that looks like an official AHEU certificate is a forgery risk and contradicts requirement FR-DOC-06. Instead the watermark was localized (*ДЕМО / ЗАҢДЫ КҮШІ ЖОҚ*) and fictional staff got realistic names.

<!-- Add earlier examples from the September–November work here: what the assistant produced, what was wrong, how you noticed and what you changed. -->

## Limitations we are aware of

- Real Platonus SSO/API and NCALayer signing are **not** implemented; official documentation and university access are required. The app uses a mock login, a Platonus simulator with fictional students and a demo signer.
- Generated code was reviewed and tested, but the team remains responsible for explaining every module during the defence.
