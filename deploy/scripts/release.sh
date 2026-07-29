#!/usr/bin/env bash
set -euo pipefail

project_dir="${PROJECT_DIR:-/opt/fullstack}"
compose_file="$project_dir/deploy/compose/compose.production.yaml"
env_file="$project_dir/deploy/compose/.env.production"
previous_file="$project_dir/deploy/compose/.env.previous"

if [[ ! -f "$env_file" ]]; then
  echo "缺少生产配置：$env_file" >&2
  exit 1
fi

cd "$project_dir"
cp "$env_file" "$previous_file"

if [[ -n "${API_IMAGE:-}" && -n "${WEB_IMAGE:-}" && -n "${APP_VERSION:-}" ]]; then
  sed -i.bak "s|^API_IMAGE=.*|API_IMAGE=$API_IMAGE|" "$env_file"
  sed -i.bak "s|^WEB_IMAGE=.*|WEB_IMAGE=$WEB_IMAGE|" "$env_file"
  sed -i.bak "s|^APP_VERSION=.*|APP_VERSION=$APP_VERSION|" "$env_file"
  rm -f "$env_file.bak"
fi

docker compose --env-file "$env_file" -f "$compose_file" pull
docker compose --env-file "$env_file" -f "$compose_file" up -d --no-deps api

container_id="$(docker compose --env-file "$env_file" -f "$compose_file" ps -q api)"
for _ in {1..30}; do
  health="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container_id")"
  if [[ "$health" == "healthy" ]]; then
    docker compose --env-file "$env_file" -f "$compose_file" up -d --no-deps web
    curl --fail --silent --show-error http://127.0.0.1/actuator/health >/dev/null
    echo "发布成功：$(grep '^APP_VERSION=' "$env_file")"
    exit 0
  fi
  if [[ "$health" == "unhealthy" || "$health" == "exited" ]]; then
    break
  fi
  sleep 5
done

docker compose --env-file "$env_file" -f "$compose_file" logs --tail=200 api >&2
echo "新版本未通过健康检查，请执行 rollback.sh" >&2
exit 1
