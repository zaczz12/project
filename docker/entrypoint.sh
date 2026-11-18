#!/bin/sh
set -e

if [ "$RUN_MIGRATIONS" = "true" ]; then
  npx drizzle-kit migrate
fi

if [ "$SEED_DEMO_DATA" = "true" ]; then
  npx tsx server/scripts/demo-users.ts
  npx tsx server/db/seed.ts
fi

exec npx tsx server/serve.ts
