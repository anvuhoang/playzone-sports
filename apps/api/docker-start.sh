#!/bin/sh
# Start command for hosts without a pre-deploy step: apply pending migrations, then serve.
set -e
node_modules/.bin/prisma migrate deploy
exec node dist/main
