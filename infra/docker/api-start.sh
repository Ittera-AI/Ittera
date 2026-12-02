#!/bin/sh
# Container entrypoint for the API: bring the schema up to date, then serve.
# Hosts like Render inject PORT; docker-compose uses the 8000 default.
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "Running database migrations..."
  alembic upgrade head
fi

exec uvicorn main:app \
  --host 0.0.0.0 \
  --port "${PORT:-8000}" \
  --proxy-headers \
  --forwarded-allow-ips="*"
