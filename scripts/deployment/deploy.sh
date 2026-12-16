#!/usr/bin/env bash
set -euo pipefail

# Production deployment script using docs/deployment/docker-compose.prod.yml.
# Fails closed if .env.production or required variables are missing.

COMPOSE_FILE="docs/deployment/docker-compose.prod.yml"
ENV_FILE="${ENV_FILE:-.env.production}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: Missing ${ENV_FILE}. Copy .env.production.example and configure secrets." >&2
  exit 1
fi

echo "1. Validating Docker Compose configuration..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" config >/dev/null

echo "2. Starting MySQL and Qdrant..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d mysql qdrant

echo "3. Running Flyway migrations (migrator profile)..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" --profile migration run --rm migrator

echo "4. Starting backend and frontend..."
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --build backend frontend

echo "5. Verifying backend health..."
for _ in $(seq 1 24); do
  HEALTH_BODY="$(curl -fsS http://127.0.0.1:80/api/v1/health || true)"
  if grep -q '"status":"UP"' <<< "$HEALTH_BODY"; then
    echo "Deployment healthy."
    exit 0
  fi
  sleep 5
done

echo "ERROR: Backend health check did not pass within 120s." >&2
exit 1
