#!/bin/sh
# Container start: apply migrations, load the fictional demo data, start the API.
set -e

/app/node_modules/.bin/prisma migrate deploy

# The seed only creates fictional roles, workflow, students and staff. New accounts get random
# 4-character passwords, printed once in the log; restarts keep them. Safe to re-run (upserts),
# refuses to run in production.
if [ "${RUN_DEMO_SEED:-false}" = "true" ]; then
  /app/node_modules/.bin/tsx prisma/seed.ts
fi

exec node dist/main.js
