# Platonus simulator (local development)

`apps/platonus-sim` is a stand-in for Platonus: a separate service with its **own database** of **fictional** students and a read-only HTTP API. UniDocs reads student data from it exactly as it will read from the real Platonus: over HTTP, with a service token, through `PlatonusStudentDataProvider`.

```
UniDocs API (3000) ──GET + Bearer token──▶ Platonus simulator (4000) ──▶ platonus_sim DB
        │                                                                 (fictional students)
        └──▶ unidocs DB (requests, documents)
```

UniDocs never reads `platonus_sim` directly, only through the API.

> The response format is **invented**. The official Platonus API format is not known yet. When it is, only `studentPath`/the paths in `platonus-student-data.provider.ts` and `platonus-response.ts` need to change.

## Setup

1. Start PostgreSQL: `npm run db:up`.
2. Copy `apps/platonus-sim/.env.example` to `apps/platonus-sim/.env`. Set the database credentials and a long random `PLATONUS_SIM_TOKEN`, for example:
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
3. In `apps/api/.env`:
   ```
   STUDENT_DATA_PROVIDER=platonus
   PLATONUS_API_BASE_URL=http://localhost:4000
   PLATONUS_API_TOKEN=<same value as PLATONUS_SIM_TOKEN>
   ```
4. Create and fill the simulator database: `npm run sim:db:setup`. It creates `platonus_sim` if needed and **recreates its tables** (the script refuses to run unless the database name contains `sim`).
5. `npm run dev` starts the simulator, API and web app together (`npm run dev:sim` for the simulator alone).

To go back to in-memory test data, set `STUDENT_DATA_PROVIDER=mock`.

## Data

80 fictional students (`apps/platonus-sim/db/seed-data.ts`), always generated the same way:

| Id | Purpose |
| --- | --- |
| PL-100001 … PL-100005 | Same students as the mock provider (`ACTIVE`, `ACADEMIC_LEAVE`, `GRADUATED`) |
| PL-100006 | `EXPELLED` |
| PL-100007 | Part-time study form |
| PL-100008 | First year, no patronymic |
| PL-100011 … PL-100082 | Generated: about 80% studying, others on leave, graduated or expelled |
| PL-999999 | Not in the database: tests the "student not found" login error |

PL-100001 … PL-100008 match the demo student accounts created by `npm run db:seed`; PL-999999 is a known-missing id for error tests.

## API

All student endpoints require `Authorization: Bearer <token>` (`401` otherwise). Only `GET`/`HEAD` are accepted (`405` otherwise). The server listens on `127.0.0.1` only.

| Request | Response |
| --- | --- |
| `GET /api/v1/students/{studentID}` | Full profile, or `404` |
| `GET /api/v1/students/{studentID}/status` | `{ studentID, status }`, or `404` |
| `GET /health` | `{ status: "ok" }`, no token needed |

Example profile:

```json
{
  "studentID": "PL-100007",
  "lastname": "Есенова",
  "firstname": "Дана",
  "patronymic": "Талғатқызы",
  "faculty": { "id": 3, "nameKZ": "…", "nameRU": "…", "nameEN": "Faculty of Humanities" },
  "specialization": { "code": "6B01701", "nameKZ": "…", "nameRU": "…", "nameEN": "Kazakh Language and Literature" },
  "courseNumber": 2,
  "groupName": "ҚТ-24-1",
  "studyForm": { "id": 2, "nameKZ": "сырттай", "nameRU": "заочная", "nameEN": "part-time" },
  "status": { "code": 1, "nameKZ": "Білім алушы", "nameRU": "Обучающийся" },
  "startDate": "01.09.2024",
  "finishDate": null
}
```

Status codes: `1` studying → `ACTIVE`, `2` academic leave → `ACADEMIC_LEAVE`, `3` graduated → `GRADUATED`, `4` expelled → `EXPELLED`.

## Fault injection

Set in `apps/platonus-sim/.env`, then restart the simulator:

| Variable | Effect | What UniDocs should do |
| --- | --- | --- |
| `PLATONUS_SIM_LATENCY_MS` | Delays every response | Above `PLATONUS_API_TIMEOUT_MS` (5000): time out, retry, then `503` |
| `PLATONUS_SIM_ERROR_RATE` | Share of `503` answers | Retry up to `PLATONUS_API_MAX_RETRIES`, then `503` |
| `PLATONUS_SIM_MALFORMED_RATE` | Share of broken bodies: truncated JSON, missing field, wrong type, **another student's record** | Reject the data, log which fields failed, answer `503`; nothing is stored |
| `PLATONUS_SIM_RATE_LIMIT_PER_MINUTE` | `429` with `Retry-After` above the limit | Back off and retry, then `503` |

## How UniDocs protects Platonus and its own data

- `GET` only, per-request timeout, limited retries with exponential backoff (`http-client.ts`).
- At most `PLATONUS_API_MAX_CONCURRENCY` (default 5) parallel requests; a bounded queue beyond that (`concurrency-limiter.ts`).
- Student ids are checked before they are put into a URL.
- Every response is validated field by field (`platonus-response.ts`): types, ranges, known status codes, real calendar dates, date order, and that the record belongs to the requested student. Any failure rejects the whole response. Error logs list field paths, never values.
- No fallback to stale data: if Platonus is unavailable or returns bad data, the action stops with `503`.
