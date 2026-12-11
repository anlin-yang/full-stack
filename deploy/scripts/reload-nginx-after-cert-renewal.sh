#!/usr/bin/env bash
set -euo pipefail

# Certbot executes deploy hooks only after a successful certificate renewal.
if [[ "${RENEWED_LINEAGE:-}" != "/etc/letsencrypt/live/anlinyang.com" ]]; then
  exit 0
fi

compose_file="/opt/fullstack/deploy/compose/compose.production.yaml"
env_file="/opt/fullstack/deploy/compose/.env.production"

docker compose --env-file "$env_file" -f "$compose_file" exec -T web nginx -t
docker compose --env-file "$env_file" -f "$compose_file" exec -T web nginx -s reload
echo "已为更新后的 anlinyang.com 证书重载 Nginx"
