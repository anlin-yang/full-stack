#!/usr/bin/env bash
set -euo pipefail

project_dir="${PROJECT_DIR:-/opt/fullstack}"
compose_file="$project_dir/deploy/compose/compose.production.yaml"
env_file="$project_dir/deploy/compose/.env.production"
previous_file="$project_dir/deploy/compose/.env.previous"

if [[ ! -f "$previous_file" ]]; then
  echo "没有可用的上一版本配置：$previous_file" >&2
  exit 1
fi

cp "$previous_file" "$env_file"
docker compose --env-file "$env_file" -f "$compose_file" pull
docker compose --env-file "$env_file" -f "$compose_file" up -d
echo "已恢复：$(grep '^APP_VERSION=' "$env_file")"
